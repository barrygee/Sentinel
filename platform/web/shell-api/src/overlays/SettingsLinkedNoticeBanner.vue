<template>
  <MapNoticeBanner :message="message" :dismissible="dismissible" @dismiss="emit('dismiss')">
    <SettingsPathText :message="message" />
    <template v-if="$slots.action" #action><slot name="action" /></template>
  </MapNoticeBanner>
</template>

<script setup lang="ts">
/**
 * `MapNoticeBanner` whose "Settings → SECTION" paths are links to that
 * Settings section, so a notice that tells the operator where to fix
 * something also takes them there. Used by the domain source notices.
 */
import MapNoticeBanner from '@sentinel/ui/overlays/MapNoticeBanner.vue'
import SettingsPathText from '@sentinel/shell-api/settings/SettingsPathText.vue'

defineProps<{
  /** The warning to show, with any Settings paths written out in it. */
  message: string
  /** Show a × button that emits `dismiss`. */
  dismissible?: boolean
}>()

const emit = defineEmits<{
  /** The operator closed the warning with the × button. */
  dismiss: []
}>()
</script>
