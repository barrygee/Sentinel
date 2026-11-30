<template>
  <span class="settings-attention-dot"><span class="sr-only">(needs attention)</span></span>
</template>

<script setup lang="ts">
/**
 * `SettingsAttentionDot` — the amber dot the Settings nav puts beside a
 * section or group holding a setting that needs attention (a setting's
 * `attention`). The hidden words make the mark heard, not only seen.
 */
</script>

<style scoped>
.settings-attention-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  margin-left: auto;
  border-radius: 50%;
  background: var(--sev-caution-text);
}
</style>
