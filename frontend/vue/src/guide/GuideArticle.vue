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
/* Settings' type, one step larger for long reading: body copy as a setting's
   description, the title as a section heading, each step as a group label, a
   sub-step as a setting's title — the same weights, tracking and inks. */
.guide-article {
  --guide-text-body: calc(var(--settings-text-body) + 1.5px); /* 15px */
  --guide-text-h1: calc(var(--settings-text-heading) + 3px); /* 24px */
  --guide-text-h2: calc(var(--settings-text-title) + 1px); /* 14px */
  --guide-text-h3: calc(var(--settings-text-value) + 2px); /* 16px */

  max-width: 760px;
  font-family: var(--font-primary);
  font-size: var(--guide-text-body);
  font-weight: 400;
  line-height: 1.7;
  color: var(--ink-secondary);
}

/* Settings' section heading (`#settings-section-heading`). */
.guide-article :deep(h1) {
  margin: 28px 0 20px;
  font-size: var(--guide-text-h1);
  font-weight: 600;
  letter-spacing: 0.16em;
  line-height: 1.3;
  text-transform: uppercase;
  color: var(--ink-strong);
}

.guide-article :deep(h1:focus) {
  outline: none;
}

/* Settings' group label (`.settings-group-label`). Space alone sets each step
   apart; no rule above it. */
.guide-article :deep(h2) {
  margin: 56px 0 16px;
  font-size: var(--guide-text-h2);
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--ink-secondary);
}

/* A setting's title (`.settings-item-label`). */
.guide-article :deep(h3) {
  margin: 32px 0 12px;
  font-size: var(--guide-text-h3);
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--ink-strong);
}

.guide-article :deep(strong) {
  font-weight: 600;
  color: var(--ink-strong);
}

.guide-article :deep(p),
.guide-article :deep(ul),
.guide-article :deep(ol) {
  margin: 0 0 16px;
}

.guide-article :deep(ul),
.guide-article :deep(ol) {
  padding-left: 24px;
}

.guide-article :deep(li) {
  margin-bottom: 10px;
}

/* No underline at rest: links stand out by the brand accent (lime when dark,
   the olive when light, which keeps AA on that palette) and by weight, so they
   don't rely on colour alone. The underline comes back on hover and focus. */
.guide-article :deep(a) {
  font-weight: 600;
  color: var(--accent-text);
  text-decoration: none;
}

.guide-article :deep(a:hover),
.guide-article :deep(a:focus-visible) {
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}

.guide-article :deep(code) {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--surface-sunken);
  font-family: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace;
  font-size: 0.88em;
  /* Commands read as values: the primary ink, like a setting's input. */
  color: var(--ink);
}

.guide-article :deep(pre) {
  margin: 4px 0 24px;
  padding: 14px 18px;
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
