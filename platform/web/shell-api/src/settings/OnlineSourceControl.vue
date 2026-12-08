<template>
  <div class="settings-datasource-wrap">
    <div class="settings-datasource-row settings-datasource-row--bare">
      <input
        v-model="urlValue"
        type="url"
        class="settings-datasource-input"
        aria-label="Online source URL"
        :placeholder="props.defaultUrl || 'https://'"
        spellcheck="false"
        autocomplete="off"
        @input="onInput"
        @keydown.enter="emit('commit')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { onlineKey } from '@sentinel/shell-api/utils/domainKeys'
import '@sentinel/shell-api/settings/styles/datasourceRow.css'

const props = defineProps<{ ns: string; defaultUrl: string }>()
const emit = defineEmits<{
  stage: [fn: () => Promise<unknown> | void]
  commit: []
}>()

const _key = onlineKey(props.ns)
const LS_KEY = `sentinel_${props.ns}_${_key}`
const urlValue = ref('')

const noDefault = props.defaultUrl === ''
function isPlaceholder(url: string): boolean {
  return !url.trim() || /^https?:\/\/?$/.test(url.trim())
}

try {
  const saved = localStorage.getItem(LS_KEY)
  if (saved && !(noDefault && isPlaceholder(saved))) urlValue.value = saved
  else if (noDefault && saved && isPlaceholder(saved)) {
    try {
      localStorage.removeItem(LS_KEY)
    } catch {}
  }
} catch {}

/**
 * Adopt the stored URL. The stored value wins over this browser's cached one
 * (the cache only paints the field before the request returns), so a change
 * made on another device or by editing the config file shows here. Runs on
 * open and again on `sentinel:config-uploaded`.
 */
async function syncFromDb(): Promise<void> {
  const data = await settingsApi.getNamespace(props.ns)
  if (!data?.[_key]) return
  const backendVal = data[_key] as string
  if (backendVal && !isPlaceholder(backendVal)) {
    if (backendVal === urlValue.value) return
    urlValue.value = backendVal
    try {
      localStorage.setItem(LS_KEY, backendVal)
    } catch {}
  } else if (noDefault) {
    // A bare `https://` left by an older build: clear it rather than show it.
    try {
      localStorage.removeItem(LS_KEY)
    } catch {}
    settingsApi.put(props.ns, _key, '')
  }
}
onMounted(syncFromDb)
useDocumentEvent('sentinel:config-uploaded', () => void syncFromDb())

function onInput(): void {
  // Each branch returns its save, so APPLY waits for it before it re-reads
  // every setting.
  emit('stage', () => {
    const val = urlValue.value.trim()
    if (val) {
      new URL(val)
      try {
        localStorage.setItem(LS_KEY, val)
      } catch {}
      return settingsApi.put(props.ns, _key, val)
    } else {
      try {
        localStorage.removeItem(LS_KEY)
      } catch {}
      return settingsApi.put(props.ns, _key, '')
    }
  })
}
</script>
