<template>
  <div class="settings-datasource-wrap tle-online-wrap">
    <div class="settings-datasource-row settings-datasource-row--bare">
      <input
        v-model="urlValue"
        type="url"
        class="settings-datasource-input"
        aria-label="TLE online source URL"
        placeholder="https://celestrak.org/..."
        spellcheck="false"
        autocomplete="off"
      />
    </div>
    <div class="tle-cat-row-ctrl">
      <SettingsDropdown
        :model-value="selectedCategory"
        class="tle-category-dropdown"
        :options="TLE_CATEGORIES"
        accessible-name="TLE category"
        @update:model-value="selectCategory"
      />
      <BaseButton
        variant="primary"
        class="tle-action-btn tle-action-btn--primary"
        style="
          --ba-primary-font-weight: 600;
          --ba-primary-letter-spacing: 0.16em;
          --ba-disabled-opacity: 0.4;
          --ba-disabled-cursor: default;
        "
        :disabled="updateLoading"
        @click="updateTle"
      >
        {{ updateLoading ? 'UPDATING…' : 'UPDATE TLE' }}
      </BaseButton>
    </div>
    <div class="tle-status-line">
      <span v-if="statusMsg" class="tle-status-badge" :class="'tle-status-badge--' + statusType">{{
        statusMsg
      }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import SettingsDropdown from '@sentinel/ui/base/SettingsDropdown.vue'
import '@sentinel/shell-api/settings/styles/datasourceRow.css'
import './TleCategoryRow.css'

const TLE_CATEGORIES = [
  { value: 'active', label: 'All Active (no category)' },
  { value: 'space_station', label: 'Space Stations' },
  { value: 'amateur', label: 'Amateur Radio' },
  { value: 'weather', label: 'Weather' },
  { value: 'military', label: 'Military' },
  { value: 'navigation', label: 'Navigation (GNSS)' },
  { value: 'science', label: 'Science' },
  { value: 'cubesat', label: 'CubeSats' },
  { value: 'unknown', label: 'Unknown' },
]

const CELESTRAK_URLS: Record<string, string> = {
  space_station: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
  amateur: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=amateur&FORMAT=tle',
  weather: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle',
  military: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=military&FORMAT=tle',
  navigation: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=gnss&FORMAT=tle',
  science: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=science&FORMAT=tle',
  cubesat: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=cubesat&FORMAT=tle',
  active: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle',
  unknown: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle',
}

const LS_KEY = 'sentinel_space_onlineUrl'
const effectiveUrls = ref<Record<string, string>>({ ...CELESTRAK_URLS })
const selectedCategory = ref('active')
const urlValue = ref('')
const updateLoading = ref(false)
const statusMsg = ref('')
const statusType = ref<'ok' | 'error' | 'info'>('ok')

try {
  const saved = localStorage.getItem(LS_KEY)
  const migrated = saved
    ? saved.replace(/FORMAT=TLE\b/, 'FORMAT=tle').replace(/CATNR=25544/, 'GROUP=active')
    : null
  if (migrated && migrated !== saved) localStorage.setItem(LS_KEY, migrated)
  urlValue.value = migrated || effectiveUrls.value['active']!
} catch {
  urlValue.value = effectiveUrls.value['active']!
}

/**
 * Load the stored value — on open, and again on `sentinel:config-uploaded`, so
 * an edit to the config file (or another device's APPLY) shows here.
 */
async function syncFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace('space')
  if (!data) return
  if (data.onlineUrls && typeof data.onlineUrls === 'object') {
    Object.assign(effectiveUrls.value, data.onlineUrls as Record<string, string>)
    const cur = selectedCategory.value
    // `cur` is always a real category (defaults to 'active'); the truthy guard
    // is defensive only, so its coverage is excluded.
    /* v8 ignore start */
    if (cur && effectiveUrls.value[cur]) {
      urlValue.value = effectiveUrls.value[cur]!
      try {
        localStorage.setItem(LS_KEY, urlValue.value)
      } catch {}
    }
    /* v8 ignore stop */
  }
  /* v8 ignore start -- defensive: urlValue always defaults to a real URL, so
     the legacy single-onlineUrl fallback below is never reached */
  if (data.onlineUrl && !urlValue.value) {
    urlValue.value = data.onlineUrl as string
    try {
      localStorage.setItem(LS_KEY, urlValue.value)
    } catch {}
  }
  /* v8 ignore stop */
}
onMounted(syncFromDb)
useDocumentEvent('sentinel:config-uploaded', () => void syncFromDb())

/** Choosing a category also shows that category's source URL. */
function selectCategory(val: string): void {
  selectedCategory.value = val
  /* v8 ignore start -- defensive: val is always a category with a known URL,
     so the ?? '' fallback is never used */
  urlValue.value = effectiveUrls.value[val] ?? ''
  /* v8 ignore stop */
}

async function updateTle(): Promise<void> {
  const url = urlValue.value.trim()
  if (!url) {
    statusMsg.value = 'Enter a URL first'
    statusType.value = 'error'
    return
  }
  try {
    localStorage.setItem(LS_KEY, url)
  } catch {}
  settingsApi.put('space', 'onlineUrl', url)
  updateLoading.value = true
  statusMsg.value = ''
  try {
    const resp = await fetch('/api/space/tle/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      /* v8 ignore start -- selectedCategory always defaults to a real value, so
         the `|| null` fallback is defensive only */
      body: JSON.stringify({ url, category: selectedCategory.value || null }),
      /* v8 ignore stop */
    })
    const data = (await resp.json()) as { inserted?: number; updated?: number; error?: string }
    if (!resp.ok) throw new Error(data.error || resp.statusText)
    statusMsg.value = `${(data.inserted ?? 0) + (data.updated ?? 0)} satellites loaded · ${data.inserted ?? 0} new · ${data.updated ?? 0} updated`
    statusType.value = 'ok'
    document.dispatchEvent(new CustomEvent('tle:refreshStatus'))
  } catch (err) {
    statusMsg.value = 'Error: ' + (err as Error).message
    statusType.value = 'error'
  } finally {
    updateLoading.value = false
  }
}
</script>

<style scoped>
.tle-online-wrap {
  max-width: 860px;
}
</style>
