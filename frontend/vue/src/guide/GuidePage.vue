<template>
  <GuideSurface :pinned="pinned" data-testid="guide-page" @keydown.esc="closeGuide">
    <GuideHeader @close="closeGuide">
      <GuideTabs :selected="selectedGuide" :panel-id="PANEL_ID" @select="selectGuide" />
    </GuideHeader>
    <div :id="PANEL_ID" role="tabpanel" :aria-labelledby="guideTabId(selectedGuide)">
      <GuideArticle ref="articleRef" :key="selectedGuide" :markdown="guides[selectedGuide]" />
    </div>
  </GuideSurface>
</template>

<script setup lang="ts">
/**
 * `GuidePage` — the getting-started page (`/getting-started/<guide>`): a top row
 * with a tab per guide, the theme toggle and ×, then the chosen guide's steps.
 *
 * Opening the page moves focus to the guide's title, so a screen reader starts
 * reading at the top; switching tabs leaves focus on the tab. Escape closes the
 * page, as it closes Settings.
 *
 * Mounted by `GuideRouteView` once the guides have loaded.
 */
import { onMounted, ref, watch } from 'vue'
import GuideArticle from './GuideArticle.vue'
import GuideHeader from './GuideHeader.vue'
import GuideSurface from './GuideSurface.vue'
import GuideTabs from './GuideTabs.vue'
import { guideTabId, GUIDES, type GuideTexts } from './guides'
import { useGuideReturn } from './useGuideReturn'
import { useGuideSelection } from './useGuideSelection'

const PANEL_ID = 'guide-panel'

defineProps<{
  /** Every guide's markdown. */
  guides: GuideTexts
  /** No footer below the page (SDR Manager-only mode). */
  pinned?: boolean
}>()

const { closeGuide } = useGuideReturn()
const { selectedGuide, selectGuide } = useGuideSelection()
const articleRef = ref<InstanceType<typeof GuideArticle> | null>(null)

// One page, so the window title names the guide showing (WCAG 2.4.2).
watch(
  selectedGuide,
  (guide) => {
    const label = GUIDES.find((candidate) => candidate.key === guide)?.tabLabel ?? ''
    document.title = `SENTINEL — GETTING STARTED: ${label.toUpperCase()}`
  },
  { immediate: true },
)

onMounted(() => articleRef.value?.focusTitle())
</script>
