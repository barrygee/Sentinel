<template>
  <!-- eslint-disable-next-line vue/no-v-html -- renderGuide escapes the markdown's HTML and sanitises its output -->
  <article ref="articleRef" class="guide-article" v-html="html" />
</template>

<script setup lang="ts">
/**
 * `GuideArticle` — one guide, rendered from its markdown: a title, then
 * numbered steps (`## 1. …`), each with its commands and a "You should see"
 * check. Its `h1` can take focus, so the page can move focus to it when the
 * guide opens or its tab changes.
 */
import { computed, ref } from 'vue'
import { renderGuide } from './renderGuide'

const props = defineProps<{
  /** The guide's markdown. */
  markdown: string
}>()

const html = computed(() => renderGuide(props.markdown))
const articleRef = ref<HTMLElement | null>(null)

/** Move focus to the guide's title (it is made focusable for this). */
function focusTitle(): void {
  const title = articleRef.value?.querySelector<HTMLElement>('h1')
  if (!title) return
  title.tabIndex = -1
  title.focus()
}

defineExpose({ focusTitle })
</script>

<style scoped>
/* Settings' type scale, so the guide and Settings read as one app. */
.guide-article {
  max-width: 760px;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: var(--settings-text-value);
  line-height: 1.6;
  color: var(--ink);
}

.guide-article :deep(h1) {
  margin: 24px 0 16px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.3;
}

.guide-article :deep(h1:focus) {
  outline: none;
}

/* Each step starts with a hairline above its heading, so the steps read as a
   numbered list of separate jobs. */
.guide-article :deep(h2) {
  margin: 36px 0 12px;
  padding-top: 20px;
  border-top: 1px solid rgba(var(--ink-rgb), 0.12);
  font-size: var(--settings-text-small);
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.guide-article :deep(p),
.guide-article :deep(ul),
.guide-article :deep(ol) {
  margin: 0 0 12px;
}

.guide-article :deep(ul),
.guide-article :deep(ol) {
  padding-left: 24px;
}

.guide-article :deep(li) {
  margin-bottom: 6px;
}

.guide-article :deep(a) {
  color: var(--accent-text-deep);
  text-underline-offset: 2px;
}

/* Inline code and command blocks: the commands to copy. A block scrolls
   sideways inside itself, so a long command never widens the page on a phone. */
.guide-article :deep(code) {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--surface-sunken);
  font-family: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace;
  font-size: 0.88em;
}

.guide-article :deep(pre) {
  margin: 0 0 16px;
  padding: 12px 16px;
  overflow-x: auto;
  border-radius: 6px;
  background: var(--surface-sunken);
}

.guide-article :deep(pre code) {
  padding: 0;
  background: none;
}

/* Tables scroll sideways inside the article on a phone, for the same reason. */
.guide-article :deep(table) {
  display: block;
  max-width: 100%;
  margin: 0 0 16px;
  overflow-x: auto;
  border-collapse: collapse;
}

.guide-article :deep(th),
.guide-article :deep(td) {
  padding: 8px 12px;
  border-bottom: 1px solid rgba(var(--ink-rgb), 0.12);
  text-align: left;
  vertical-align: top;
}

.guide-article :deep(th) {
  font-size: var(--settings-text-caption);
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ink-secondary);
}
</style>
