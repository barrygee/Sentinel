<template>
  <div class="settings-datasource-wrap">
    <div
      class="settings-datasource-row settings-datasource-row--dropdown settings-datasource-row--bare"
    >
      <SettingsDropdown
        v-model="selected"
        :options="dropdownOptions"
        :placeholder="placeholderText"
        :disabled="isLoading || dropdownOptions.length === 0"
        accessible-name="ADS-B source SDR"
      />
    </div>
    <p v-if="hint" class="settings-datasource-hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * Picks which SDR Manager device produces the samples behind ADS-B.
 *
 * The receiver *URL* (`ADSB_OFFGRID_URL`) says where to read decoded aircraft from; this
 * says which dongle produced them. They are separate facts — a decoder can sit
 * anywhere — and until this existed the receiver was anonymous, so Sentinel
 * could neither tune it to 1090 MHz nor stop anything else retuning it. See
 * ADR-0003.
 *
 * Devices come from the SDR hosts already registered in Settings → SDR, so
 * there is nothing to type: an operator picks the dongle they already named.
 * Staged like every other setting in the panel, and saved by APPLY CHANGES. It
 * used to save the moment it was picked, which left Apply reporting "no
 * changes" right after the operator had changed it — and looked broken.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { clearAdsbSource, getAdsbSource, setAdsbSource } from '../services/adsbSourceApi'
import SettingsDropdown, {
  type SettingsDropdownOption,
} from '@sentinel/ui/base/SettingsDropdown.vue'
import { getCapability } from '@sentinel/shell-api/shell/capabilities'
import type { RadioSummary } from '@sentinel/shell-api/shell/radioCapability'
import {
  deviceReservation,
  reservationLabel,
  sdrManagerDeviceKey,
  useRadioReservations,
} from '@sentinel/shell-api/shell/radioReservations'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import '@sentinel/shell-api/settings/styles/datasourceRow.css'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

/** A device option's `value` is `${hostId}:${deviceId}` — the two ids the backend needs, in one. */
const listedDevices = ref<SettingsDropdownOption[]>([])
/** The configured radios, to tell which devices COMMS's APRS or SEA's AIS decode is using. */
const radios = ref<RadioSummary[]>([])
const reservations = useRadioReservations()

/**
 * The device options, with any device whose radio another section decodes on
 * (APRS, AIS) locked: one dongle can't be tuned to 1090 MHz and to another
 * channel at once. Computed, so an applied change elsewhere shows at once. The
 * chosen device is never locked, so the current setting always stays visible.
 */
const devices = computed<SettingsDropdownOption[]>(() =>
  listedDevices.value.map((option) => {
    const holder =
      option.value === selected.value
        ? null
        : deviceReservation(option.value, radios.value, reservations.value)
    return holder === null ? option : { ...option, lockedReason: reservationLabel(holder) }
  }),
)
const selected = ref('')
const isLoading = ref(true)
const hostCount = ref(0)
/** True when the *selected* device is no longer offered by its SDR host. */
const withdrawn = ref(false)
/** True when the *selected* device's SDR host did not answer, so it couldn't be listed. */
const hostUnreachable = ref(false)
let refreshTimer: ReturnType<typeof setInterval> | null = null
/**
 * Set when the control goes away, so the initial load cannot start a timer
 * after it has gone.
 *
 * `onMounted` awaits two requests before scheduling the refresh, and an unmount
 * during that window runs `onBeforeUnmount` *first* — leaving nothing to clear
 * the interval that is about to be created, and a poller running for the life
 * of the page against a control that no longer exists.
 */
let isUnmounted = false

/**
 * How often the list re-reads the SDR host's devices.
 *
 * A device's visibility or enabled state can change from the SDR host's own console
 * at any moment, and this list is how an operator decides what to point AIR at
 * — a stale one offers a dongle that has since been withdrawn. Sentinel's fleet
 * poller already refreshes its snapshot every couple of seconds, so this only
 * has to re-read that cached view, not reach the Pi.
 */
const REFRESH_INTERVAL_MS = 5000

/**
 * True while the persisted choice is written into the dropdown, so the model
 * watcher can tell hydration apart from an operator's pick and not re-save what
 * the backend already had.
 */
let isHydrating = false

/**
 * What the dropdown offers: the devices, plus an explicit "unset" row once one
 * is chosen — the custom dropdown has no empty entry of its own.
 */
const dropdownOptions = computed<SettingsDropdownOption[]>(() =>
  selected.value ? [{ value: '', label: 'Not set' }, ...devices.value] : devices.value,
)

const placeholderText = computed(() => {
  if (isLoading.value) return 'Loading…'
  if (hostCount.value === 0) return 'No SDR hosts — add one in SDR settings'
  if (devices.value.length === 0) return 'No devices published by your SDR hosts'
  return 'Not set'
})

const hint = computed(() => {
  if (hostUnreachable.value) {
    return 'The selected SDR’s host is not reachable. AIR cannot claim it until the host is back, or pick another.'
  }
  if (withdrawn.value) {
    return 'The selected SDR is no longer public/enabled on its SDR host. AIR cannot claim it until that is changed, or pick another.'
  }
  if (isLoading.value || devices.value.length > 0) return ''
  if (hostCount.value === 0) {
    return 'Add an SDR host under Settings → SDR first; its SDRs will appear here.'
  }
  // An SDR host only publishes devices its operator marked public, so an empty
  // list is far more often a visibility toggle than a missing dongle.
  return 'Your SDR hosts are reachable but publish no SDRs. Check each device is enabled.'
})

/**
 * Build the option list from every enabled host's devices, read through the
 * radio platform's `radioSites` capability (Air never sees the SDR host admin
 * API). With no radio platform registered there is nothing to offer.
 */
async function loadDevices(): Promise<void> {
  withdrawn.value = false
  hostUnreachable.value = false
  const fleet = (await getCapability('radioSites')?.listDevices()) ?? { hostCount: 0, hosts: [] }
  hostCount.value = fleet.hostCount
  try {
    radios.value = (await getCapability('radio')?.listRadios()) ?? []
  } catch {
    // Without the radio list nothing can be shown as locked; the devices still list.
    radios.value = []
  }

  const options: SettingsDropdownOption[] = []
  for (const host of fleet.hosts) {
    for (const device of host.devices) {
      // Unusable and disabled devices are not offered as sources. Both are the
      // operator saying on the SDR host side that this dongle is not for
      // sharing or not in service, and picking one here would claim and tune
      // hardware they have withdrawn.
      //
      // The one already *selected* is kept in the list even when withdrawn,
      // and labelled as such. Dropping it would silently empty the control
      // and leave the operator with no clue which dongle AIR was pointed at.
      const value = `${host.id}:${device.deviceId}`
      const isOffered = device.enabled && device.usable
      if (!isOffered && value !== selected.value) continue
      if (!isOffered) withdrawn.value = true
      options.push({
        value,
        // Names the host as well as the device: two Pis can each have a
        // dongle called "ADSB", and picking the wrong one would tune a
        // receiver in another room.
        label: `${host.label} — ${device.name}` + (isOffered ? '' : ' (no longer published)'),
      })
    }
  }
  // An unreachable host contributes no devices at all, so the saved choice
  // would have no row and the dropdown would read "Not set" — while the SDR
  // section, reading the same saved setting, padlocks that radio for ADS-B.
  // Keep it listed, named after the radio that streams from it.
  if (selected.value && !options.some((option) => option.value === selected.value)) {
    hostUnreachable.value = true
    options.push({
      value: selected.value,
      label: `${unlistedDeviceName(selected.value)} (host not reachable)`,
    })
  }
  listedDevices.value = options
  isLoading.value = false
}

/**
 * A name for a device its host didn't list: the name of the radio that streams
 * from it, or failing that its raw device id.
 */
function unlistedDeviceName(deviceKey: string): string {
  const radio = radios.value.find(
    (candidate) =>
      sdrManagerDeviceKey(candidate.sdrManagerHostId, candidate.sdrManagerDeviceId) === deviceKey,
  )
  return radio?.name || deviceKey.slice(deviceKey.indexOf(':') + 1)
}

async function loadSelection(): Promise<void> {
  const source = await getAdsbSource()
  // An unreachable backend leaves the current choice alone rather than
  // blanking the control.
  if (source === null) return
  isHydrating = true
  selected.value =
    source.configured && source.sdr_manager_host_id !== null && source.sdr_manager_device_id
      ? `${source.sdr_manager_host_id}:${source.sdr_manager_device_id}`
      : ''
  isHydrating = false
}

/**
 * Persist the chosen device, or clear it when "Not set" is picked. Run by
 * APPLY CHANGES. Throws when the backend refuses or cannot be reached, so the
 * panel reports ERROR rather than SAVED — the API client returns null on
 * failure instead of throwing.
 */
async function saveSelection(value: string): Promise<void> {
  if (!value) {
    if ((await clearAdsbSource()) === null) throw new Error('Could not clear the ADS-B source')
    return
  }
  // `device_id` itself contains a colon ("serial:ABC"), so split once only.
  const separator = value.indexOf(':')
  const hostId = Number(value.slice(0, separator))
  const deviceId = value.slice(separator + 1)
  /* v8 ignore start -- defensive: every option value is built from a numeric
     host id and a non-empty device id in loadDevices, so this cannot trip from
     the UI; it guards a hand-edited stored setting. */
  if (!Number.isFinite(hostId) || !deviceId) return
  /* v8 ignore stop */
  if ((await setAdsbSource(hostId, deviceId)) === null) {
    throw new Error('Could not save the ADS-B source')
  }
}

// Watched rather than handled on a change event: the dropdown is a listbox, so
// its model is the only signal that the operator picked something.
watch(
  selected,
  (value) => {
    if (isHydrating) return
    emit('stage', () => saveSelection(value))
  },
  // Synchronous so the `isHydrating` flag still stands when the watcher runs:
  // the default pre-flush would fire after hydration had already cleared it,
  // and the restored choice would be treated as an operator's pick.
  { flush: 'sync' },
)

// The panel stays mounted while closed, so a pick that was never applied would
// still be showing next time it opens. Re-read the saved choice on each open,
// as the panel drops unapplied changes then too.
const settingsStore = useSettingsStore()
watch(
  () => settingsStore.open,
  (isOpen) => {
    if (isOpen) void loadSelection()
  },
)

onMounted(async () => {
  // Selection first: `loadDevices` needs it to know which withdrawn device to
  // keep listed rather than silently dropping the operator's choice.
  await loadSelection()
  await loadDevices()
  isLoading.value = false
  if (isUnmounted) return
  refreshTimer = setInterval(() => {
    void loadDevices()
  }, REFRESH_INTERVAL_MS)
})

onBeforeUnmount(() => {
  isUnmounted = true
  if (refreshTimer !== null) clearInterval(refreshTimer)
})
</script>

<style scoped>
.settings-datasource-hint {
  margin: 6px 0 0;
  font-size: var(--settings-text-small);
  line-height: 1.5;
  /* A colour of its own, not an opacity over an inherited one: inherited, it
     was near-black on the dark Settings page. */
  color: var(--ink-secondary);
}
</style>
