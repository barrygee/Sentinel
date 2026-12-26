<template>
  <dl class="mesh-fact-list">
    <div v-for="fact in facts" :key="fact.label" class="mesh-fact">
      <dt>{{ fact.label }}</dt>
      <dd :class="{ 'mesh-fact-code': fact.isCode }">{{ fact.value }}</dd>
    </div>
  </dl>
</template>

<script lang="ts">
/** One labelled fact. */
export interface MeshFact {
  label: string
  value: string
  /** Bytes or a key, set with even digits. */
  isCode?: boolean
}
</script>

<script setup lang="ts">
/** Labelled facts about a packet or a node. */
defineProps<{ facts: MeshFact[] }>()
</script>

<style scoped>
/* Stacked like the app's data cells: caption above, value below. */
.mesh-fact-list {
  display: grid;
  gap: 12px;
  margin: 0;
}

.mesh-fact {
  display: grid;
  gap: 4px;
}

.mesh-fact dt {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-fact dd {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
  letter-spacing: 0.06em;
}

/* Bytes and keys: even digits, in the app's own face. */
.mesh-fact-code {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;
  font-size: 13px;
  font-weight: 400;
}
</style>
