import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  claimAdsbSource,
  releaseAdsbSource,
  type AdsbClaim,
  type AdsbClaimError,
} from '../services/adsbSourceApi'

/**
 * Cadence for retrying before any claim has succeeded, when the server has not
 * yet had a chance to state its own. Matches the renewal interval it asks for
 * in practice, so the rhythm does not visibly change once a claim lands.
 */
const RETRY_INTERVAL_SECONDS = 30

/**
 * What the server would answer with no source chosen, said here instead: a
 * fresh install has none, and asking every 30 s only fills the console with
 * 409s. Same code and wording as the backend's, so the notice reads the same.
 */
export const NO_SOURCE_ERROR: AdsbClaimError = {
  code: 'no_source',
  message: 'No SDR Manager device is set as the ADS-B source. Choose one in Settings → AIR.',
}

/** Whether `air.offgridSdrSource` names a device, by the same test the backend applies. */
export function isAdsbSourceSet(storedSource: unknown): boolean {
  if (typeof storedSource !== 'object' || storedSource === null) return false
  const source = storedSource as Record<string, unknown>
  return (
    typeof source.sdr_manager_host_id === 'number' &&
    typeof source.sdr_manager_device_id === 'string' &&
    source.sdr_manager_device_id !== ''
  )
}

/**
 * Holds the SDR Manager dongle behind ADS-B for as long as AIR is watching.
 *
 * A dongle serves one tuned purpose at a time. While AIR is showing aircraft
 * it needs that purpose to be 1090 MHz, and it needs nothing else to change
 * it — so entering AIR takes a lease on the device and tunes it, and leaving
 * gives it back. See Sentinel ADR-0003. The dongle is AIR's only source, so
 * it is held.
 *
 * The lease has a TTL on the SDR host's side, so this renews on a timer. That is what
 * makes a closed tab, a slept laptop or a crashed browser release the device
 * without having run any cleanup — the renewals simply stop, and SDR host lets
 * go. Releasing on unmount only makes it prompt.
 */
export function useAdsbSourceClaim() {
  const settingsStore = useSettingsStore()
  const sourceIsSet = computed(() =>
    isAdsbSourceSet(settingsStore.getSetting<unknown>('air', 'offgridSdrSource', null)),
  )
  const claim = ref<AdsbClaim | null>(null)
  const error = ref<AdsbClaimError | null>(null)
  const isClaiming = ref(false)
  let renewalTimer: ReturnType<typeof setInterval> | null = null

  function stopRenewals(): void {
    if (renewalTimer !== null) {
      clearInterval(renewalTimer)
      renewalTimer = null
    }
  }

  /**
   * Claim or renew, recording whichever of a lease or a reason came back.
   *
   * `force` is only ever passed by an operator acting on a `device_reserved`
   * message — never by the renewal timer, which must not quietly win a fight it
   * lost a moment ago.
   */
  async function acquire(force = false): Promise<void> {
    // Nothing to claim: say so without asking, and wait for a source to be
    // chosen (the watch below) instead of retrying on a timer.
    if (!sourceIsSet.value) {
      stopRenewals()
      claim.value = null
      error.value = NO_SOURCE_ERROR
      return
    }
    isClaiming.value = true
    const result = await claimAdsbSource(force)
    isClaiming.value = false

    if ('error' in result) {
      error.value = result.error
      claim.value = null
      // Keep trying. A device someone else is using, or a Pi that is rebooting,
      // usually becomes available again, and retrying picks it up without the
      // operator doing anything.
      //
      // The timer is (re)started here rather than only on success, because a
      // *first* attempt that fails would otherwise leave no timer at all — the
      // one case where retrying matters most is the one that would never retry.
      // The server has stated no cadence (there is no claim), so this is the
      // local default; a later success replaces it with the server's own.
      scheduleRenewals(RETRY_INTERVAL_SECONDS)
      return
    }

    error.value = null
    claim.value = result.claim
    scheduleRenewals(result.claim.renew_within_seconds)
  }

  /**
   * (Re)start the renewal timer at the cadence the server asked for.
   *
   * The interval comes from the response rather than being hard-coded here,
   * because the TTL it has to stay inside is the SDR host's, and a client guessing
   * would either renew pointlessly often or let the lease lapse.
   */
  function scheduleRenewals(seconds: number): void {
    stopRenewals()
    const interval = Math.max(5, seconds) * 1000
    renewalTimer = setInterval(() => {
      void acquire()
    }, interval)
  }

  /** The operator's override, offered after a `device_reserved` refusal. */
  async function takeControl(): Promise<void> {
    await acquire(true)
  }

  // Claimed as AIR opens, before it mounts, so the dongle is tuning while
  // the map loads.
  void acquire()

  // A source chosen (or cleared) in Settings while AIR is open: claim it now,
  // or give the old one back.
  watch(sourceIsSet, (isSet) => {
    void acquire()
    if (!isSet) void releaseAdsbSource()
  })

  onMounted(() => {
    // A release fired from `beforeunload` is best-effort — the request uses
    // `keepalive` so the browser lets it out — but the lease's own expiry is
    // what actually guarantees the device comes back.
    window.addEventListener('beforeunload', releaseAdsbSource)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', releaseAdsbSource)
    stopRenewals()
    void releaseAdsbSource()
  })

  return {
    /** The live claim, or null when nothing is held. */
    claim,
    /** Why the last attempt failed, or null. */
    error,
    isClaiming,
    takeControl,
  }
}
