<template>
  <div class="settings-connectivity-wrap">
    <BaseSegmentedSetting
      class="settings-connectivity-mode"
      :model-value="mode"
      :options="SOURCE_MODE_OPTIONS"
      accessible-name="Connectivity mode"
      reselectable
      @update:model-value="selectMode"
    />
    <div v-if="differingSections.length > 0" class="settings-connectivity-override-summary">
      <div class="settings-conn-override-heading">SECTION OVERRIDES</div>
      <BaseWarningNotice
        v-if="hasPickedMode"
        :message="`These section overrides will be set to ${modeLabel(mode)} when you click APPLY CHANGES.`"
      />
      <div
        v-for="section in differingSections"
        :key="section.ns"
        class="settings-conn-override-row"
      >
        <span class="settings-conn-override-ns">{{ section.ns.toUpperCase() }}</span>
        <span
          class="settings-conn-override-val"
          :class="'settings-conn-override-val--' + section.mode"
          >{{ modeLabel(section.mode) }}</span
        >
        <template v-if="hasPickedMode">
          <span class="settings-conn-override-arrow" aria-hidden="true">→</span>
          <span class="sr-only">will become</span>
          <span class="settings-conn-override-val" :class="'settings-conn-override-val--' + mode">{{
            modeLabel(mode)
          }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * The app-wide connectivity mode: ONLINE or OFF GRID.
 *
 * Each section (Air, Space, Sea) also stores its own mode in `sourceOverride`,
 * so picking one here sets every section to it — the sections' own pickers are
 * for running one section differently afterwards. Sections already set
 * differently are listed so that reset is never a surprise.
 */
import { computed, onMounted, ref } from 'vue'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import BaseSegmentedSetting from '@sentinel/ui/base/BaseSegmentedSetting.vue'
import BaseWarningNotice from '@sentinel/ui/base/BaseWarningNotice.vue'
import {
  APP_MODE_STORAGE_KEY,
  SOURCE_MODE_LABELS,
  SOURCE_MODE_OPTIONS,
  SOURCE_MODE_SECTIONS,
  asSourceMode,
  sectionModeStorageKey,
  type SourceMode,
} from '@sentinel/shell-api/utils/sourceMode'

const appStore = useAppStore()

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const mode = ref<SourceMode>(readCachedMode())
/** Each section's stored mode; null when unset, which means "follows the app". */
const sectionModes = ref<Record<string, SourceMode | null>>(readCachedSectionModes())
/** True once a mode has been picked here, so the list shows what each section becomes. */
const hasPickedMode = ref(false)

function readCachedMode(): SourceMode {
  try {
    return asSourceMode(localStorage.getItem(APP_MODE_STORAGE_KEY)) ?? 'offgrid'
  } catch {
    return 'offgrid'
  }
}

function readCachedSectionModes(): Record<string, SourceMode | null> {
  const modes: Record<string, SourceMode | null> = {}
  for (const section of SOURCE_MODE_SECTIONS) {
    try {
      modes[section] = asSourceMode(localStorage.getItem(sectionModeStorageKey(section)))
    } catch {
      modes[section] = null
    }
  }
  return modes
}

function modeLabel(sourceMode: SourceMode): string {
  return SOURCE_MODE_LABELS[sourceMode]
}

/** Sections running in a different mode from the one selected here. */
const differingSections = computed(() =>
  SOURCE_MODE_SECTIONS.flatMap((ns) => {
    const sectionMode = sectionModes.value[ns]
    return sectionMode && sectionMode !== mode.value ? [{ ns, mode: sectionMode }] : []
  }),
)

function selectMode(nextMode: SourceMode): void {
  hasPickedMode.value = true
  mode.value = nextMode
  // Awaited as one promise: APPLY CHANGES reloads the page shortly after the
  // staged work resolves, and an unfinished section write would be lost.
  emit('stage', () => {
    for (const section of SOURCE_MODE_SECTIONS) {
      try {
        localStorage.setItem(sectionModeStorageKey(section), nextMode)
      } catch {}
    }
    try {
      localStorage.setItem(APP_MODE_STORAGE_KEY, nextMode)
    } catch {}
    appStore.setConnectivityMode(nextMode)
    window.dispatchEvent(new CustomEvent('sentinel:sourceOverrideChanged'))
    return Promise.all([
      ...SOURCE_MODE_SECTIONS.map((section) =>
        settingsApi.put(section, 'sourceOverride', nextMode),
      ),
      settingsApi.put('app', 'connectivityMode', nextMode),
    ])
  })
}

onMounted(async () => {
  const appSettings = await settingsApi.getNamespace('app')
  const backendMode = asSourceMode(appSettings?.connectivityMode)
  if (backendMode && backendMode !== mode.value) {
    mode.value = backendMode
    try {
      localStorage.setItem(APP_MODE_STORAGE_KEY, backendMode)
    } catch {}
    appStore.setConnectivityMode(backendMode)
  }
  // The backend is authoritative for section modes too (another device, or a
  // hand-edit of the config file, may have changed them).
  const sectionSettings = await Promise.all(
    SOURCE_MODE_SECTIONS.map((section) => settingsApi.getNamespace(section)),
  )
  SOURCE_MODE_SECTIONS.forEach((section, sectionIndex) => {
    const stored = asSourceMode(sectionSettings[sectionIndex]?.sourceOverride)
    if (stored) sectionModes.value[section] = stored
  })
})
</script>

<style scoped>
.settings-connectivity-wrap {
  display: flex;
  flex-direction: column;
  gap: 26px;
}

/* Right-aligned in its card whatever the summary below holds, like the other
   settings' controls. */
.settings-connectivity-mode {
  align-self: flex-end;
}

/* No fill, no border, no inset — like the cards themselves it sits directly on
   the panel canvas, separated by space alone. */
.settings-connectivity-override-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  background: transparent;
}

/* Matches .settings-group-label, so the heading inside the box reads as the
   same kind of label as the group headings above the cards. */
.settings-conn-override-heading {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-title);
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--ink-secondary);
  margin-bottom: 4px;
}

.settings-conn-override-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.settings-conn-override-ns {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.18em;
  color: rgba(var(--ink-rgb), 0.6);
  width: 52px;
}

.settings-conn-override-arrow {
  font-size: var(--settings-text-caption);
  color: rgba(var(--ink-rgb), 0.3);
  width: 32px;
  text-align: center;
  flex-shrink: 0;
}

.settings-conn-override-val {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-caption);
  font-weight: 600;
  letter-spacing: 0.18em;
}

.settings-conn-override-val--online {
  color: var(--accent-text-deep);
}
.settings-conn-override-val--offgrid {
  color: var(--danger-strong);
}
</style>
