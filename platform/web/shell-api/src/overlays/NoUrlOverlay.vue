<template>
  <NoDataOverlay
    v-if="visible"
    :domain="domain"
    :title="title"
    :message="message"
    @open-settings="openSettings"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { onlineKey } from '@sentinel/shell-api/utils/domainKeys'
import NoDataOverlay from '@sentinel/ui/overlays/NoDataOverlay.vue'
import {
  resolveSectionMode,
  sectionModeStorageKey,
  type SourceMode,
} from '@sentinel/shell-api/utils/sourceMode'

const props = defineProps<{ domain: string }>()

const appStore = useAppStore()
const settingsStore = useSettingsStore()

const hasUrl = ref(true)

function _readSourceOverride(): string | null {
  try {
    return localStorage.getItem(sectionModeStorageKey(props.domain))
  } catch {
    return null
  }
}

const _sourceOverride = ref(_readSourceOverride())

function _effectiveMode(): SourceMode {
  return resolveSectionMode(_sourceOverride.value, appStore.connectivityMode)
}

// The space domain has no remote data source — satellite positions are
// propagated locally from TLE data stored in the SQLite database. So the gate
// is "does the DB hold TLE data?" rather than "is a URL configured?".
const _isSpace = props.domain === 'space'

// The land domain is also URL-less: its data is the local APRS decoder (a
// sidecar that plots stations directly), not a configured feed URL. So the map
// base always shows and APRS markers populate it as packets arrive — the
// URL gate does not apply.
const _isLand = props.domain === 'land'

// Sea is URL-less off grid: it reads its SDR decoder, and a
// missing SDR is said by the section's own notice (the same full-screen
// card), so this gate only applies to it online. Air has no online source and
// mounts no overlay.

const title = computed(() =>
  _isSpace ? 'No satellite data available.' : 'No data source configured.',
)

const message = computed(() => {
  if (_isSpace) {
    return 'No satellite TLE data is stored in the local database. Import TLE data — or set a Data Source URL and fetch it — in settings to continue.'
  }
  // Off grid nothing gates on a URL (see checkWithBackend), so this is online.
  return `Online mode is active but no Data Source URL has been set for ${props.domain.toUpperCase()}. Configure a URL in settings or switch connectivity mode to continue.`
})
const visible = computed(() => !hasUrl.value)

// While the overlay is up the section has no usable content, so NoDataOverlay
// suppresses the surrounding map chrome for as long as it is mounted.

function _isPlaceholder(url: string): boolean {
  const t = url.trim()
  return !t || /^https?:\/\/?$/.test(t) || /^http:\/\/localhost\/?$/.test(t)
}

function _lsGet(key: string): string {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

/**
 * Online URL check against the locally cached setting, for when the backend
 * can't be asked. Only online sections reach here (see checkWithBackend).
 */
function check() {
  const url = _lsGet(`sentinel_${props.domain}_${onlineKey(props.domain)}`)
  hasUrl.value = url.length > 0 && !_isPlaceholder(url)
}

async function checkWithBackend() {
  // Land is served entirely by the local APRS decoder — never gate its map on a
  // configured URL.
  if (_isLand) {
    hasUrl.value = true
    return
  }

  // Space has no remote data source: gate purely on whether the local TLE
  // database holds any satellites, in both online and offgrid modes.
  if (_isSpace) {
    try {
      const res = await fetch('/api/space/tle/status')
      if (!res.ok) {
        hasUrl.value = true
        return
      }
      const data = (await res.json()) as { total?: number }
      hasUrl.value = (data.total ?? 0) > 0
    } catch {
      // Backend unreachable — don't block the section on a transient failure.
      hasUrl.value = true
    }
    return
  }

  // Off grid SEA reads its SDR decoder, so there is no URL to check;
  // its own notice explains a missing SDR.
  if (_effectiveMode() === 'offgrid') {
    hasUrl.value = true
    return
  }

  const ns = props.domain
  const urlKey = onlineKey(ns)
  try {
    const res = await fetch(`/api/settings/${ns}`)
    if (!res.ok) {
      check()
      return
    }
    const data = (await res.json()) as Record<string, unknown>
    const backendUrl = (data[urlKey] as string) ?? ''
    if (backendUrl && !_isPlaceholder(backendUrl)) {
      hasUrl.value = true
      try {
        localStorage.setItem(`sentinel_${ns}_${urlKey}`, backendUrl)
      } catch {}
    } else {
      hasUrl.value = false
    }
  } catch {
    check()
  }
}

function openSettings() {
  settingsStore.openPanel(props.domain)
}

function onSettingsClosed() {
  _sourceOverride.value = _readSourceOverride()
  checkWithBackend()
}

watch(
  () => appStore.connectivityMode,
  () => {
    checkWithBackend()
  },
)
watch(_sourceOverride, () => {
  checkWithBackend()
})

onMounted(() => {
  checkWithBackend()
  window.addEventListener('sentinel:sourceOverrideChanged', onSettingsClosed)
})
onUnmounted(() => {
  window.removeEventListener('sentinel:sourceOverrideChanged', onSettingsClosed)
})

useDocumentEvent('settings-panel-closed', onSettingsClosed)
</script>
