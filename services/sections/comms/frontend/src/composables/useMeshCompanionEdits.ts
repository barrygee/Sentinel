import { computed, onMounted, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  meshCompanionErrors,
  newMeshCompanion,
  tidyMeshCompanion,
  type MeshCompanion,
  type MeshCompanionErrors,
} from '../constants/meshCompanion'
import { loadMeshCompanion, saveMeshCompanion } from '../services/meshCompanionApi'

/** What {@link useMeshCompanionEdits} needs from the control. */
export interface MeshCompanionEditsOptions {
  /** Hands APPLY CHANGES the function that saves the edits (the control's `stage` emit). */
  stage: (apply: () => Promise<void>) => void
  /** Saves the radio's Bluetooth PIN. */
  savePin: (pin: string) => Promise<void>
}

/** The companion radio being edited, and the ways to change it. */
export interface MeshCompanionEdits {
  /** The radio as edited, or null when there is none. */
  companion: Ref<MeshCompanion | null>
  /** The radio as saved, or null when there is none. */
  saved: Ref<MeshCompanion | null>
  /** The PIN typed but not saved. */
  typedPin: Ref<string>
  /** Whether the form is open. */
  open: Ref<boolean>
  /** What APPLY CHANGES found wrong. */
  errors: Ref<MeshCompanionErrors>
  /** Why the last APPLY CHANGES could not save, or "". */
  saveError: Ref<string>
  /** Whether anything differs from what is saved. */
  hasEdits: ComputedRef<boolean>
  add: () => void
  /** Changes some of the radio's fields (only while there is one to edit). */
  update: (fields: Partial<MeshCompanion>) => void
  setPin: (pin: string) => void
  /** Drops the edits; a new radio goes altogether. */
  revert: () => void
  remove: () => void
}

/** Thrown to tell APPLY CHANGES that the radio was not saved; the reason is on show. */
export class MeshCompanionNotSavedError extends Error {
  override name = 'MeshCompanionNotSavedError'
}

const sameCompanion = (first: MeshCompanion | null, second: MeshCompanion | null): boolean =>
  first === second ||
  (first !== null &&
    second !== null &&
    (Object.keys(second) as (keyof MeshCompanion)[]).every(
      (field) => first[field] === second[field],
    ))

/**
 * Edits the MeshCore companion radio (`comms.meshCompanion`) for Settings: every
 * change waits for APPLY CHANGES, and is dropped when Settings is opened again.
 * A typed PIN follows the setting, to its own write-only endpoint.
 */
export function useMeshCompanionEdits(options: MeshCompanionEditsOptions): MeshCompanionEdits {
  const saved = ref<MeshCompanion | null>(null)
  const companion = ref<MeshCompanion | null>(null)
  const typedPin = ref('')
  const open = ref(false)
  const errors = ref<MeshCompanionErrors>({})
  const saveError = ref('')

  const hasEdits = computed(
    () => !sameCompanion(saved.value, companion.value) || typedPin.value !== '',
  )

  function clearErrors(): void {
    errors.value = {}
    saveError.value = ''
  }

  function show(stored: MeshCompanion | null): void {
    saved.value = stored
    companion.value = stored && { ...stored }
    typedPin.value = ''
    open.value = false
    clearErrors()
  }

  /** Show what is saved, dropping every edit. */
  async function load(): Promise<void> {
    const loaded = await loadMeshCompanion()
    if (loaded !== undefined) show(loaded)
  }

  function add(): void {
    companion.value = newMeshCompanion()
    open.value = true
  }

  function update(fields: Partial<MeshCompanion>): void {
    companion.value = { ...(companion.value as MeshCompanion), ...fields }
    options.stage(applyAll)
  }

  function setPin(pin: string): void {
    typedPin.value = pin.trim()
    options.stage(applyAll)
  }

  function remove(): void {
    companion.value = null
    typedPin.value = ''
    open.value = false
    clearErrors()
    if (saved.value) options.stage(applyAll)
  }

  /** APPLY CHANGES: check the radio, save it, then its PIN. */
  async function applyAll(): Promise<void> {
    if (!hasEdits.value) return
    clearErrors()
    const tidied = companion.value && tidyMeshCompanion(companion.value)
    // Only Bluetooth has a PIN: one typed before changing the connection is dropped.
    const pin = tidied?.transport === 'ble' ? typedPin.value : ''
    const problems = tidied ? meshCompanionErrors(tidied, pin) : {}
    if (Object.keys(problems).length > 0) {
      errors.value = problems
      open.value = true
      throw new MeshCompanionNotSavedError('The companion radio needs correcting')
    }
    try {
      await saveMeshCompanion(tidied)
      saved.value = tidied
      companion.value = tidied && { ...tidied }
      if (pin) await options.savePin(pin)
    } catch (error) {
      saveError.value = (error as Error).message
      throw new MeshCompanionNotSavedError(saveError.value)
    }
    show(tidied)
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
    companion,
    saved,
    typedPin,
    open,
    errors,
    saveError,
    hasEdits,
    add,
    update,
    setPin,
    revert: () => show(saved.value),
    remove,
  }
}
