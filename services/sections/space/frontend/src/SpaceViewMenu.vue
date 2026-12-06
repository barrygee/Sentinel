<script setup lang="ts">
/**
 * The Space rail's VIEW button: one rail button that opens a sub-panel holding
 * the MAP / GLOBE choice and, while the globe shows, AUTO-ROTATE — the same
 * click-to-expand mechanic as MAP LAYERS. The button has its own eye icon; the
 * highlighted option in the panel (and the button's accessible name) say which
 * view is on.
 *
 * The view itself lives in the Space store (persisted, flat map by default),
 * so the section reopens in whichever view was used last.
 */
import BaseIconButton from '@sentinel/ui/base/BaseIconButton.vue'
import IconRailAccordion from '@sentinel/ui/base/IconRailAccordion.vue'
import { computed } from 'vue'
import SpaceGlobeRotateButton from './SpaceGlobeRotateButton.vue'
import SpaceViewIcon from './SpaceViewIcon.vue'
import SpaceViewModeSwitch from './SpaceViewModeSwitch.vue'
import { useSpaceStore } from './stores/space'

const spaceStore = useSpaceStore()

const globeShowing = computed(() => spaceStore.viewMode === '3d')
// The name carries the current view, so a screen reader hears it without opening the panel.
const accessibleName = computed(() => `View: ${globeShowing.value ? 'globe' : 'map'}`)
</script>

<template>
  <IconRailAccordion panel-id="space-view-panel">
    <template #trigger="{ open: viewPanelOpen, toggle: toggleViewPanel }">
      <BaseIconButton
        id="space-view-btn"
        class="sm-btn"
        style="--ba-rail-transition: color 0.15s ease"
        :class="{ active: viewPanelOpen }"
        :active="viewPanelOpen"
        tooltip-side="left"
        tooltip="VIEW"
        :accessible-name="accessibleName"
        aria-controls="space-view-panel"
        :aria-expanded="viewPanelOpen"
        @click="toggleViewPanel"
      >
        <SpaceViewIcon />
      </BaseIconButton>
    </template>
    <template #panel>
      <SpaceViewModeSwitch :mode="spaceStore.viewMode" @select="spaceStore.setViewMode" />
      <!-- Auto-rotate only means something on the globe. -->
      <SpaceGlobeRotateButton
        v-if="globeShowing"
        :active="spaceStore.globeAutoRotate"
        @toggle="spaceStore.toggleGlobeAutoRotate()"
      />
    </template>
  </IconRailAccordion>
</template>
