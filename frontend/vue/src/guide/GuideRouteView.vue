<template>
  <GuidePage v-if="guides" :guides="guides" :pinned="pinned" />
  <GuideUnavailable v-else-if="unavailable" :pinned="pinned" />
  <!-- Covers the map while the guides load, as the page will. -->
  <GuideSurface v-else :pinned="pinned" data-testid="guide-loading" aria-busy="true">
    <span class="sr-only">Loading the guide</span>
  </GuideSurface>
</template>

<script setup lang="ts">
/**
 * The `/getting-started/...` route's view: loads the guides from the docs service, then
 * shows the guide page — or, when the service is left out or down, the
 * "guide unavailable" page.
 */
import { onMounted, ref } from 'vue'
import GuidePage from './GuidePage.vue'
import GuideSurface from './GuideSurface.vue'
import GuideUnavailable from './GuideUnavailable.vue'
import { loadGuides } from './guideSource'
import type { GuideTexts } from './guides'

defineProps<{
  /** No footer below the page (SDR Manager-only mode). */
  pinned?: boolean
}>()

const guides = ref<GuideTexts | null>(null)
const unavailable = ref(false)

onMounted(async () => {
  try {
    guides.value = await loadGuides()
  } catch (error) {
    console.error('[sentinel] getting-started guide unavailable:', error)
    unavailable.value = true
  }
})
</script>
