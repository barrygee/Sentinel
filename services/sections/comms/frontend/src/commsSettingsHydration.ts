import { useCommsStore, type AprsLabelFieldMap } from './stores/comms'
import type { AllSettings } from '@sentinel/shell-api/shell/settingsHydration'

/**
 * Comms's boot hydration (moved out of `main.ts`, F1): the APRS station label
 * fields. Same cross-device rationale as Air's label fields — adopt the stored
 * choice, or seed the DB from this browser's current one when the key has
 * never been written.
 */
export function hydrateCommsFromSettings(settings: AllSettings): void {
  const commsStore = useCommsStore()
  const remoteAprsFields = settings.comms?.labelDataPoints as Partial<AprsLabelFieldMap> | undefined
  if (
    remoteAprsFields &&
    typeof remoteAprsFields === 'object' &&
    !Array.isArray(remoteAprsFields)
  ) {
    commsStore.setAprsLabelFields({ ...commsStore.aprsLabelFields, ...remoteAprsFields })
  } else {
    fetch('/api/settings/comms/labelDataPoints', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: commsStore.aprsLabelFields }),
    }).catch(() => {})
  }
}
