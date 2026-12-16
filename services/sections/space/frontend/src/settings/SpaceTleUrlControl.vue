<template>
  <div class="settings-datasource-wrap tle-url-wrap">
    <div class="settings-datasource-row settings-datasource-row--bare">
      <input
        :value="urlValue"
        type="url"
        class="settings-datasource-input"
        aria-label="URL to download TLE data from"
        :placeholder="TLE_CATEGORY_URLS[selectedCategory]"
        spellcheck="false"
        autocomplete="off"
        @input="editUrl"
        @change="showUrlInUse"
      />
    </div>
    <div class="tle-cat-row-ctrl">
      <SettingsDropdown
        :model-value="selectedCategory"
        class="tle-category-dropdown"
        :options="TLE_CATEGORIES"
        accessible-name="Category for the downloaded TLE data"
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
        :disabled="downloadLoading"
        @click="downloadTle"
      >
        {{ downloadLoading ? 'UPDATING…' : 'UPDATE TLE' }}
      </BaseButton>
    </div>
    <div class="tle-status-line" role="status">
      <span v-if="statusMsg" class="tle-status-badge" :class="'tle-status-badge--' + statusType">{{
        statusMsg
      }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import SettingsDropdown from '@sentinel/ui/base/SettingsDropdown.vue'
import { TLE_CATEGORIES, TLE_CATEGORY_URLS } from './tleCategories'
import '@sentinel/shell-api/settings/styles/datasourceRow.css'
import './TleCategoryRow.css'

const emit = defineEmits<{ stage: [stagedWriter: () => Promise<unknown> | void] }>()

// Each category has a built-in URL; the operator can give any of them another
// one, saved on APPLY CHANGES. Only their own URLs are stored, so a release that
// changes a built-in URL reaches everyone who kept it.
const ownUrls = ref<Record<string, string>>({})
const selectedCategory = ref('active')
const urlValue = ref(categoryUrl())
const downloadLoading = ref(false)
const statusMsg = ref('')
const statusType = ref<'ok' | 'error'>('ok')

/** The URL the selected category downloads from: the operator's own, else the built-in one. */
function categoryUrl(): string {
  return ownUrls.value[selectedCategory.value] ?? TLE_CATEGORY_URLS[selectedCategory.value]!
}

/** Load the saved URLs: on open, and again when the settings file or another device changes them. */
async function syncFromDb(): Promise<void> {
  const spaceSettings = await settingsApi.getNamespace('space')
  if (!spaceSettings) return
  ownUrls.value = Object.fromEntries(
    Object.entries(spaceSettings.tleSourceUrls ?? {}).filter(
      ([category, url]) => category in TLE_CATEGORY_URLS && typeof url === 'string' && url.trim(),
    ),
  )
  urlValue.value = categoryUrl()
}
onMounted(syncFromDb)
useDocumentEvent('sentinel:config-uploaded', () => void syncFromDb())

/** Choosing a category also shows that category's source URL. */
function selectCategory(category: string): void {
  selectedCategory.value = category
  urlValue.value = categoryUrl()
}

/** Keep the typed URL for this category; an empty field, or the built-in URL, goes back to built-in. */
function editUrl(event: Event): void {
  urlValue.value = (event.target as HTMLInputElement).value
  const typedUrl = urlValue.value.trim()
  const { [selectedCategory.value]: _replaced, ...otherUrls } = ownUrls.value
  const isOwnUrl = typedUrl !== '' && typedUrl !== TLE_CATEGORY_URLS[selectedCategory.value]
  ownUrls.value = isOwnUrl ? { ...otherUrls, [selectedCategory.value]: typedUrl } : otherUrls
  // Reads the URLs when APPLY runs, so one write covers every category edited.
  emit('stage', () => settingsApi.put('space', 'tleSourceUrls', ownUrls.value))
}

/** On leaving the field, show the URL that will be used (the built-in one if it was cleared). */
function showUrlInUse(): void {
  urlValue.value = categoryUrl()
}

async function downloadTle(): Promise<void> {
  showUrlInUse()
  const url = urlValue.value
  downloadLoading.value = true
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
    downloadLoading.value = false
  }
}
</script>

<style scoped>
.tle-url-wrap {
  max-width: 860px;
}
</style>
