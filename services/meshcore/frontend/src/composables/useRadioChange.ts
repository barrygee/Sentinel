import { ref, type Ref } from 'vue'
import { MeshApiError } from '../api/meshApi'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'

const SIGN_IN_NEEDED_STATUS = 403

/** Make changes to the radio's settings one at a time, and say why when one fails. */
export function useRadioChange(): {
  isSaving: Ref<boolean>
  /** Why the last change failed, or ''. */
  changeError: Ref<string>
  /** Carry out a change; true when it was made. `failure` is said when the API gives no reason. */
  change: (makeChange: () => Promise<void>, failure: string) => Promise<boolean>
} {
  const store = useMeshMessagesStore()
  const isSaving = ref(false)
  const changeError = ref('')

  async function change(makeChange: () => Promise<void>, failure: string): Promise<boolean> {
    if (isSaving.value) return false
    isSaving.value = true
    changeError.value = ''
    try {
      await makeChange()
      return true
    } catch (error) {
      if (error instanceof MeshApiError && error.status === SIGN_IN_NEEDED_STATUS) {
        // The password was changed since: ask for the new one.
        store.setSignedIn(false)
      } else {
        changeError.value = (error instanceof MeshApiError ? error.reason : null) ?? failure
      }
      return false
    } finally {
      isSaving.value = false
    }
  }

  return { isSaving, changeError, change }
}
