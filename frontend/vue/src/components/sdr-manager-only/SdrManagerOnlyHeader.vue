<template>
  <AppNavBar>
    <GuideLinkButton />
  </AppNavBar>
</template>

<script setup lang="ts">
/**
 * `SdrManagerOnlyHeader` — the nav bar of SDR Manager-only mode: the logo and,
 * where the full app lists its sections, the getting-started guide link. It is
 * the same `AppNavBar` the full app uses, so both modes have the same bar.
 */
import AppNavBar from '@/components/shared/AppNavBar.vue'
import GuideLinkButton from '@/components/shared/GuideLinkButton.vue'
</script>
