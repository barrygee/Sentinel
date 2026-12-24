import { computed, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  meshBrokerErrors,
  newMeshBroker,
  tidyMeshBroker,
  type MeshBroker,
  type MeshBrokerErrors,
} from '../constants/meshBrokers'
import { loadMeshBrokers, saveMeshBrokers } from '../services/meshBrokersApi'

/** What {@link useMeshBrokerEdits} needs from the control. */
export interface MeshBrokerEditsOptions {
  /** Hands APPLY CHANGES the function that saves every edit (the control's `stage` emit). */
  stage: (apply: () => Promise<void>) => void
  /** Saves one broker's password; "" forgets the saved one. */
  savePassword: (brokerId: string, password: string) => Promise<void>
}

/** The broker list being edited, and the ways to change it. */
export interface MeshBrokerEdits {
  /** The brokers as edited, new ones last. */
  brokers: Ref<MeshBroker[]>
  /** Passwords typed but not saved, by broker id. */
  typedPasswords: Ref<Record<string, string>>
  /** The broker whose form is open, or null. */
  openBrokerId: Ref<string | null>
  /** What APPLY CHANGES found wrong, by broker id. */
  errors: Ref<Record<string, MeshBrokerErrors>>
  /** Why the last APPLY CHANGES could not save the list, or "". */
  saveError: Ref<string>
  /** How many saved brokers are removed but not applied yet. */
  removedCount: ComputedRef<number>
  /** The broker as saved, or undefined for a new one. */
  savedBroker: (brokerId: string) => MeshBroker | undefined
  /** Whether a broker differs from what is saved. */
  isEdited: (broker: MeshBroker) => boolean
  add: () => void
  /** Changes some of a broker's fields. */
  update: (brokerId: string, fields: Partial<MeshBroker>) => void
  setPassword: (brokerId: string, password: string) => void
  /** Drops one broker's edits; a new broker goes altogether. */
  revert: (brokerId: string) => void
  remove: (brokerId: string) => void
}

/** Thrown to tell APPLY CHANGES that the brokers were not saved; the reasons are on show. */
export class MeshBrokersNotSavedError extends Error {
  override name = 'MeshBrokersNotSavedError'
}

const sameBroker = (first: MeshBroker, second: MeshBroker): boolean =>
  (Object.keys(second) as (keyof MeshBroker)[]).every((field) => first[field] === second[field])

/**
 * Edits the MeshCore broker list (`comms.meshBrokers`) for Settings: every
 * change waits for APPLY CHANGES, and is dropped when Settings is opened again.
 * The list is one setting, so it is saved whole; typed passwords follow it,
 * each to its own write-only endpoint.
 */
export function useMeshBrokerEdits(options: MeshBrokerEditsOptions): MeshBrokerEdits {
  const saved = ref<MeshBroker[]>([])
  const brokers = ref<MeshBroker[]>([])
  const typedPasswords = ref<Record<string, string>>({})
  const openBrokerId = ref<string | null>(null)
  const errors = ref<Record<string, MeshBrokerErrors>>({})
  const saveError = ref('')

  const savedBroker = (brokerId: string): MeshBroker | undefined =>
    saved.value.find((broker) => broker.id === brokerId)

  function isEdited(broker: MeshBroker): boolean {
    const stored = savedBroker(broker.id)
    return !stored || !sameBroker(stored, broker) || Boolean(typedPasswords.value[broker.id])
  }

  const removedCount = computed(
    () =>
      saved.value.filter((stored) => !brokers.value.some((broker) => broker.id === stored.id))
        .length,
  )
  const hasEdits = computed(() => removedCount.value > 0 || brokers.value.some(isEdited))

  function clearErrors(): void {
    errors.value = {}
    saveError.value = ''
  }

  /** Show what is saved, dropping every edit. */
  async function load(): Promise<void> {
    const loaded = await loadMeshBrokers()
    if (!loaded) return
    saved.value = loaded
    brokers.value = loaded.map((broker) => ({ ...broker }))
    typedPasswords.value = {}
    openBrokerId.value = null
    clearErrors()
  }

  function add(): void {
    const broker = newMeshBroker([...saved.value, ...brokers.value])
    brokers.value = [...brokers.value, broker]
    openBrokerId.value = broker.id
  }

  // Merged into the broker as it is now: autofill can change several fields at once.
  function update(brokerId: string, fields: Partial<MeshBroker>): void {
    brokers.value = brokers.value.map((broker) =>
      broker.id === brokerId ? { ...broker, ...fields } : broker,
    )
    options.stage(applyAll)
  }

  function setPassword(brokerId: string, password: string): void {
    typedPasswords.value = { ...typedPasswords.value, [brokerId]: password }
    options.stage(applyAll)
  }

  function forgetEdits(brokerId: string): void {
    const { [brokerId]: _password, ...otherPasswords } = typedPasswords.value
    typedPasswords.value = otherPasswords
    const { [brokerId]: _errors, ...otherErrors } = errors.value
    errors.value = otherErrors
    if (openBrokerId.value === brokerId) openBrokerId.value = null
  }

  function revert(brokerId: string): void {
    const stored = savedBroker(brokerId)
    brokers.value = stored
      ? brokers.value.map((broker) => (broker.id === brokerId ? { ...stored } : broker))
      : brokers.value.filter((broker) => broker.id !== brokerId)
    forgetEdits(brokerId)
  }

  function remove(brokerId: string): void {
    const wasSaved = savedBroker(brokerId) !== undefined
    brokers.value = brokers.value.filter((broker) => broker.id !== brokerId)
    forgetEdits(brokerId)
    if (wasSaved) options.stage(applyAll)
  }

  /** The passwords to send: those typed, and "" for a broker whose username was cleared. */
  function passwordsToSave(tidied: readonly MeshBroker[]): [brokerId: string, password: string][] {
    return tidied.flatMap((broker): [string, string][] => {
      const typed = typedPasswords.value[broker.id]
      if (!broker.username) return savedBroker(broker.id)?.username ? [[broker.id, '']] : []
      return typed ? [[broker.id, typed]] : []
    })
  }

  /** APPLY CHANGES: check every broker, save the list, then the passwords. */
  async function applyAll(): Promise<void> {
    if (!hasEdits.value) return
    clearErrors()
    const tidied = brokers.value.map(tidyMeshBroker)
    const problems = tidied
      .map((broker) => [broker.id, meshBrokerErrors(broker)] as const)
      .filter(([, brokerErrors]) => Object.keys(brokerErrors).length > 0)
    const [firstProblem] = problems
    if (firstProblem) {
      errors.value = Object.fromEntries(problems)
      openBrokerId.value = firstProblem[0]
      throw new MeshBrokersNotSavedError('A broker needs correcting')
    }
    const passwords = passwordsToSave(tidied)
    try {
      await saveMeshBrokers(tidied)
      saved.value = tidied
      brokers.value = tidied.map((broker) => ({ ...broker }))
      for (const [brokerId, password] of passwords) {
        await options.savePassword(brokerId, password)
        forgetEdits(brokerId)
      }
    } catch (error) {
      saveError.value = (error as Error).message
      throw new MeshBrokersNotSavedError(saveError.value)
    }
    typedPasswords.value = {}
    openBrokerId.value = null
  }

  onMounted(() => void load())
  // Fired after any APPLY CHANGES and after a config file edit: an edit still
  // waiting here (refused, or just typed) is kept.
  useDocumentEvent('sentinel:config-uploaded', () => {
    if (!hasEdits.value) void load()
  })
  const settingsStore = useSettingsStore()
  watch(
    () => settingsStore.open,
    (panelOpen) => {
      if (panelOpen) void load()
    },
  )

  return {
    brokers,
    typedPasswords,
    openBrokerId,
    errors,
    saveError,
    removedCount,
    savedBroker,
    isEdited,
    add,
    update,
    setPassword,
    revert,
    remove,
  }
}
