<template>
  <div
    id="settings-panel"
    ref="panelRef"
    :role="pinned ? 'region' : 'dialog'"
    :aria-modal="pinned ? undefined : 'true'"
    aria-labelledby="settings-section-heading"
    tabindex="-1"
    :class="{
      'settings-panel-visible': store.open,
      'settings-panel--pinned': pinned,
    }"
    @keydown="onKeydown"
  >
    <!-- `theme-dark` keeps the nav on the rail charcoal, as the app's rails are. -->
    <SettingsNav
      id="settings-sidebar"
      class="theme-dark"
      :class="{ 'settings-sidebar--collapsed': !store.sidebarOpen }"
      :sections="navSectionEntries"
      :active-section="activeSection"
      :groups="searchQuery.trim() ? [] : navLinks"
      :current-group-key="currentLinkKey"
      @select="selectSectionFromNav"
      @jump="followNavLink"
    />

    <div id="settings-content">
      <div id="settings-header">
        <div id="settings-section-heading">
          <span>{{ sectionHeading }}</span>
        </div>
        <div id="settings-header-tools">
          <BaseSearchField
            id="settings-search-inner"
            v-model="searchQuery"
            input-id="settings-search-input"
            input-type="text"
            clear-id="settings-search-clear"
            label="Search all settings"
            placeholder="Search all settings"
            :landmark="false"
          />
        </div>
      </div>

      <!-- On a phone the nav is one row of sections, so a section's pages are listed here. -->
      <SettingsNavGroupLinks
        v-if="sectionPages.length > 0 && !searchQuery.trim()"
        :section-label="sectionHeading"
        :groups="navLinks"
        :current-group-key="currentLinkKey"
        as-row
        @jump="followNavLink"
      />

      <div id="settings-body" ref="bodyRef" @scroll.passive="updateCurrentGroup">
        <!-- Keyed, so DISCARD remounts every control on the values just reloaded. -->
        <div :key="bodyKey" class="settings-page">
          <!-- Search results -->
          <template v-if="searchQuery.trim()">
            <div v-if="searchResults.length === 0" class="settings-empty">No results found</div>
            <div v-else class="settings-grid">
              <SettingsGroupCard
                v-for="group in searchResultGroups"
                :key="group.section"
                :label="group.sectionLabel"
                :card-id="`settings-results-${group.section}`"
              >
                <SettingRow
                  v-for="item in group.items"
                  :key="item.id"
                  :item="item"
                  :pending="pending"
                  start-open
                  @stage="stagePending"
                  @commit="commitAll"
                />
              </SettingsGroupCard>
            </div>
          </template>

          <!-- Section items -->
          <template v-else>
            <div v-if="currentSectionItems.length === 0" class="settings-empty">
              Settings coming soon
            </div>
            <div v-else class="settings-grid">
              <SettingsAttentionNotices :notices="sectionAttentionNotices" @go="goToSetting" />
              <SettingsGroupCard
                v-for="group in currentSectionGroups"
                v-show="group.page === currentPage"
                :key="group.key"
                :label="isAloneOnPage(group) ? undefined : group.label"
                :card-id="group.cardId"
                :collapsible="group.label !== undefined && !isAloneOnPage(group)"
                :open="openGroupKeys.has(group.key)"
                @toggle="toggleGroup(group.key)"
              >
                <SettingRow
                  v-for="item in group.items"
                  :key="item.id"
                  :item="item"
                  :pending="pending"
                  @stage="stagePending"
                  @commit="commitAll"
                />
                <!-- The full map credits, closed, at the foot of the MAP group:
                     the maps hide their own credit once moved. -->
                <MapCreditsFootnote v-if="group.key === MAP_GROUP_KEY" />
              </SettingsGroupCard>
            </div>
          </template>
        </div>
      </div>

      <SettingsUnsavedBar
        id="settings-footer"
        :changed-labels="changedLabels"
        :status-message="applyStatusMsg"
        :status-class="applyStatusClass"
        @apply="commitAll"
        @discard="discardAll"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import './SettingsPanel.css'
import { ref, computed, watch, nextTick } from 'vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useDialog } from '@/composables/useDialog'
import type { SettingItem } from '@sentinel/shell-api/types/settings'
import SettingRow from './settings/SettingRow.vue'
import SettingsNav, { type SettingsNavSection } from './settings/SettingsNav.vue'
import SettingsNavGroupLinks, { type SettingsNavGroup } from './settings/SettingsNavGroupLinks.vue'
import SettingsGroupCard from './settings/SettingsGroupCard.vue'
import SettingsAttentionNotices, {
  type SettingsAttentionNotice,
} from './settings/SettingsAttentionNotices.vue'
import SettingsUnsavedBar from './settings/SettingsUnsavedBar.vue'
import './settings/appSettings'
import MapCreditsFootnote from './settings/map-credits/MapCreditsFootnote.vue'

/** App Settings' MAP group (`section:groupLabel`), where the map credits footnote sits. */
const MAP_GROUP_KEY = 'app:MAP'
import { getSettingItems } from '@sentinel/shell-api/shell/settingsRegistry'
import { useOfferedSettingsSections } from '@/composables/useOfferedSettingsSections'
import BaseSearchField from '@sentinel/ui/base/BaseSearchField.vue'
import { refreshSettingsFromBackend } from '@/shell/applySettings'
import { createSearchRecord, searchRecords } from '@/search/textSearch'
import { isOfferedInAppMode } from '@/shell/appMode'

// Re-exported for back-compat: this type used to be defined here. Prefer
// importing from '@sentinel/shell-api/types/settings' directly in new code.
export type { SettingItem }

const props = withDefaults(
  defineProps<{
    /**
     * The panel is the whole page (SDR Manager-only mode) rather than a dialog
     * over the map: a landmark region in the page's flow, with no focus trap
     * and no Escape to close, since there is nothing behind it to return to.
     */
    pinned?: boolean
  }>(),
  { pinned: false },
)

const store = useSettingsStore()

const activeSection = ref('app')
const searchQuery = ref('')
const panelRef = ref<HTMLElement | null>(null)
const bodyRef = ref<HTMLElement | null>(null)
// Bumped by DISCARD to remount every control on the reloaded values.
const bodyKey = ref(0)

// Modal-dialog behaviour: trap focus while open, Escape to close, restore focus
// to the trigger on close (WCAG 4.1.2 / 2.4.3 / 2.1.2). The panel is display:none
// when closed, so it leaves the a11y tree without needing aria-hidden.
const dialog = useDialog({
  // A pinned panel is never a dialog, so it never traps focus or takes it on open.
  isOpen: computed(() => store.open && !props.pinned),
  container: panelRef,
  onClose: () => store.closePanel(),
  // Focus the dialog container (tabindex="-1") rather than the search field, so
  // the modal focus contract still holds (focus enters the dialog, Escape +
  // tab-trapping work) without auto-highlighting the search input on open.
  initialFocus: () => panelRef.value,
})
function onKeydown(event: KeyboardEvent): void {
  if (!props.pinned) dialog.onKeydown(event)
}
const pending = ref<Map<string, () => Promise<unknown> | void>>(new Map())
const applyStatusMsg = ref('')
const applyStatusClass = ref('')

// Every Settings section and item comes from the registry: core registers
// 'app' (./settings/appSettings), each section registers its own (F3). A domain
// section is offered — in the nav and in search — only while it is enabled.
const {
  sections: navSections,
  isSectionOffered,
  offeredSections: visibleSections,
} = useOfferedSettingsSections()
// Only what this app mode offers (SDR Manager-only mode trims App Settings).
const allSettings = getSettingItems().filter(isOfferedInAppMode)

const sectionHeading = computed(() => {
  if (searchQuery.value.trim()) return 'SEARCH RESULTS'
  const section = navSections.find((candidate) => candidate.key === activeSection.value)
  if (!section) return activeSection.value
  if (currentPage.value !== undefined) return `${section.label} › ${currentPage.value}`
  return section.key === 'app' ? section.label : section.label + ' SETTINGS'
})

const currentSectionItems = computed(() =>
  allSettings.filter((setting) => setting.section === activeSection.value),
)

/** The active section's pages, in order: none for a section shown whole. */
const sectionPages = computed(() => [
  ...new Set(currentSectionItems.value.flatMap(({ page }) => (page === undefined ? [] : [page]))),
])

/** The page showing, or undefined in a section without pages. */
const currentPage = computed(
  () => sectionPages.value.find((page) => page === store.activePage) ?? sectionPages.value[0],
)

/** A run of the active section's settings under one group heading (or none, at the top). */
interface SettingsGroup {
  /** `<section>:<groupLabel>`. */
  key: string
  /** The heading, or undefined for settings listed before any group heading. */
  label: string | undefined
  /** The page the group is on, in a section with pages. */
  page: string | undefined
  /** The id of the group's card, which the nav's jump links point at. */
  cardId: string
  items: SettingItem[]
}

/**
 * The active section's settings, split into groups: a setting with a
 * `groupLabel` different from the one before it starts a new group, and a
 * setting without one stays in the group above it (Band Plan sits under
 * FREQUENCY DATA).
 */
const currentSectionGroups = computed<SettingsGroup[]>(() => {
  const groups: SettingsGroup[] = []
  for (const item of currentSectionItems.value) {
    let currentGroup = groups.at(-1)
    if (
      !currentGroup ||
      (item.groupLabel !== undefined && item.groupLabel !== currentGroup.label)
    ) {
      const key = `${item.section}:${item.groupLabel ?? ''}`
      currentGroup = {
        key,
        label: item.groupLabel,
        page: item.page,
        cardId: `settings-group-${key.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`,
        items: [],
      }
      groups.push(currentGroup)
    }
    currentGroup.items.push(item)
  }
  return groups
})

/**
 * The groups whose cards are open. Every card with a heading starts folded,
 * on each visit to Settings and each change of section; the nav and attention
 * notices open the card they jump to.
 */
const openGroupKeys = ref(new Set<string>())

/** Whether a group is all its page has: its card is headed by the page's title, and never folds. */
function isAloneOnPage({ page }: SettingsGroup): boolean {
  return (
    page !== undefined &&
    currentSectionGroups.value.filter((group) => group.page === page).length === 1
  )
}

function toggleGroup(groupKey: string): void {
  const next = new Set(openGroupKeys.value)
  if (!next.delete(groupKey)) next.add(groupKey)
  openGroupKeys.value = next
}

function openGroup(groupKey: string): void {
  if (!openGroupKeys.value.has(groupKey)) toggleGroup(groupKey)
}

/** The settings that need attention now, in every section offered. */
const attentionItems = computed(() =>
  allSettings.filter((setting) => isSectionOffered(setting.section) && setting.attention?.()),
)

const sectionAttentionNotices = computed<SettingsAttentionNotice[]>(() =>
  allSettings.flatMap((setting) => {
    if (setting.section !== activeSection.value) return []
    const message = setting.attention?.()
    return message ? [{ id: setting.id, label: setting.label, message }] : []
  }),
)

const navSectionEntries = computed<SettingsNavSection[]>(() =>
  visibleSections.value.map((section) => ({
    key: section.key,
    // "App Settings" reads as "App" beside AIR, SEA…; the heading keeps the full name.
    label: section.label.replace(/\s+settings$/i, ''),
    needsAttention: attentionItems.value.some((setting) => setting.section === section.key),
  })),
)

const navGroups = computed<SettingsNavGroup[]>(() =>
  currentSectionGroups.value.flatMap((group) =>
    group.label === undefined
      ? []
      : [
          {
            key: group.key,
            label: group.label,
            cardId: group.cardId,
            needsAttention: group.items.some((setting) => attentionItems.value.includes(setting)),
          },
        ],
  ),
)

/** What the nav lists under the section: its pages, or its groups if it has none. */
const navLinks = computed<SettingsNavGroup[]>(() => {
  if (sectionPages.value.length === 0) return navGroups.value
  return sectionPages.value.flatMap((page) => {
    const groups = currentSectionGroups.value.filter((group) => group.page === page)
    return groups.slice(0, 1).map(({ cardId }) => ({
      key: page,
      label: page,
      cardId,
      needsAttention: groups
        .flatMap(({ items }) => items)
        .some((setting) => attentionItems.value.includes(setting)),
    }))
  })
})

const currentLinkKey = computed(() => currentPage.value ?? currentGroupKey.value)

function followNavLink(linkKey: string): void {
  if (sectionPages.value.length === 0) void jumpToGroup(linkKey)
  else showPage(linkKey)
}

/** Show one page of the section. The others stay mounted, so what was changed on them is kept. */
function showPage(page: string): void {
  if (page === currentPage.value) return
  store.activePage = page
  openGroupKeys.value = new Set()
  /* v8 ignore start -- pages are only picked while the panel is mounted; the guard only
     narrows the ref's type. */
  if (bodyRef.value) bodyRef.value.scrollTop = 0
  /* v8 ignore stop */
}

/** The group whose card is at the top of the scrolled page, for the nav to mark. */
const currentGroupKey = ref<string | null>(null)

function updateCurrentGroup(): void {
  const body = bodyRef.value
  /* v8 ignore start -- the scroll that calls this comes from the body element
     itself, so it is always mounted; the guard only narrows the ref's type. */
  if (!body) return
  /* v8 ignore stop */
  const bodyTop = body.getBoundingClientRect().top
  const scrolledToEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 2
  let current: string | null = navGroups.value[0]?.key ?? null
  for (const group of navGroups.value) {
    const card = document.getElementById(group.cardId)
    if (card && card.getBoundingClientRect().top - bodyTop <= 48) current = group.key
  }
  // The last cards may be too short to ever reach the top: at the end, the last one is in view.
  if (scrolledToEnd && body.scrollTop > 0) current = navGroups.value.at(-1)?.key ?? current
  currentGroupKey.value = current
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** Open a group's card, scroll it to the top and move focus to its heading. */
async function jumpToGroup(groupKey: string): Promise<void> {
  const group = navGroups.value.find((candidate) => candidate.key === groupKey)
  const card = group && document.getElementById(group.cardId)
  if (!card) return
  openGroup(groupKey)
  await nextTick()
  card.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  // Every nav group is a headed card, and a headed card folds, so its heading
  // is the toggle button: focus that.
  const toggle = card.querySelector<HTMLElement>('.settings-group-card-toggle')
  /* v8 ignore start -- the toggle always exists for a nav group (see above);
     the optional call only narrows querySelector's nullable type. */
  toggle?.focus({ preventScroll: true })
  /* v8 ignore stop */
  currentGroupKey.value = groupKey
}

/** Take the operator to a setting from its warning: open its card, scroll to it, focus it. */
async function goToSetting(settingId: string): Promise<void> {
  const group = currentSectionGroups.value.find((candidate) =>
    candidate.items.some((item) => item.id === settingId),
  )
  if (group?.page !== undefined) showPage(group.page)
  if (group) openGroup(group.key)
  await nextTick()
  const row = document.getElementById(`settings-item-${settingId}`)
  if (!row) return
  const foldedToggle = row.querySelector<HTMLElement>(
    '.settings-item-toggle[aria-expanded="false"]',
  )
  foldedToggle?.click()
  await nextTick()
  row.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  const focusTarget = row.querySelector<HTMLElement>('.settings-item-toggle') ?? row
  if (focusTarget === row) row.tabIndex = -1
  focusTarget.focus({ preventScroll: true })
}

/** The titles of the settings with changes waiting for APPLY CHANGES. */
const changedLabels = computed(() =>
  [...pending.value.keys()].map(
    (settingId) => allSettings.find((setting) => setting.id === settingId)?.label ?? settingId,
  ),
)

// Prepared once: the shared matcher lower-cases each field up front.
const settingRecords = allSettings.map((setting) =>
  createSearchRecord(setting, [
    setting.label,
    setting.desc,
    setting.searchTerms ?? '',
    setting.sectionLabel,
  ]),
)

const searchResults = computed<SettingItem[]>(() => {
  const query = searchQuery.value.trim()
  /* v8 ignore start -- searchResults is only read while a search query is active
     (it sits behind v-if="searchQuery.trim()"), so query is never empty here */
  if (!query) return []
  /* v8 ignore stop */
  return searchRecords(settingRecords, query).filter((setting) => isSectionOffered(setting.section))
})

const searchResultGroups = computed(() => {
  const groups: Record<string, { section: string; sectionLabel: string; items: SettingItem[] }> = {}
  const sectionOrder: string[] = []
  searchResults.value.forEach((item) => {
    if (!groups[item.section]) {
      groups[item.section] = { section: item.section, sectionLabel: item.sectionLabel, items: [] }
      sectionOrder.push(item.section)
    }
    groups[item.section].items.push(item)
  })
  return sectionOrder.map((sectionKey) => groups[sectionKey])
})

/** Open a section from the nav: on its first page, if it has pages. */
function selectSectionFromNav(key: string): void {
  store.activePage = null
  selectSection(key)
}

function selectSection(key: string): void {
  activeSection.value = key
  searchQuery.value = ''
  pending.value.clear()
  // The store names the section too, so the URL follows it (`/settings/<key>`).
  store.activeSection = key
  currentGroupKey.value = navGroups.value[0]?.key ?? null
  // Each section opens with its cards folded.
  openGroupKeys.value = new Set()
  /* v8 ignore start -- sections are only picked while the panel is mounted
     (its nav, or the store while open); the guard only narrows the ref's type. */
  if (bodyRef.value) bodyRef.value.scrollTop = 0
  /* v8 ignore stop */
}

function stagePending(id: string, fn: () => Promise<unknown> | void): void {
  pending.value.set(id, fn)
}

function showApplyStatus(msg: string, isError: boolean): void {
  applyStatusMsg.value = msg
  applyStatusClass.value = isError ? 'settings-apply-status--error' : 'settings-apply-status--ok'
  setTimeout(() => {
    applyStatusMsg.value = ''
    applyStatusClass.value = ''
  }, 2500)
}

/**
 * Drop every change waiting for APPLY CHANGES: re-apply what is saved to the
 * whole app (a control may already show its change on the map), then remount
 * the controls so each shows the saved value again.
 */
async function discardAll(): Promise<void> {
  pending.value.clear()
  await refreshSettingsFromBackend()
  bodyKey.value += 1
}

async function commitAll(): Promise<void> {
  if (pending.value.size === 0) {
    showApplyStatus('NO CHANGES', false)
    return
  }
  const promises: Promise<unknown>[] = []
  let hasError = false
  pending.value.forEach((fn) => {
    try {
      const result = fn()
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        promises.push(result as Promise<unknown>)
      }
    } catch {
      hasError = true
    }
  })
  if (hasError) {
    showApplyStatus('ERROR', true)
    return
  }
  try {
    await Promise.all(promises)
  } catch {
    showApplyStatus('ERROR', true)
    return
  }
  pending.value.clear()
  // Bring the whole running app in line with what was just saved, in place of
  // a page reload: the same apply as boot, then every control, map and store
  // that loads its own setting re-reads it. Settings stays open where it was.
  await refreshSettingsFromBackend()
  showApplyStatus('SAVED', false)
}

// A card outside Settings asked to land on one setting (`store.openSetting`):
// once the panel is open on that section, open the setting's card and focus it.
watch(
  [() => store.focusSetting, () => store.open, activeSection],
  ([focus, isOpen, section]) => {
    if (!focus || !isOpen || focus.section !== section) return
    store.clearSettingFocus()
    void goToSetting(focus.settingId)
  },
  { flush: 'post' },
)

// A settings URL picked while the panel is open (`/settings/<key>`) switches to
// it, just as clicking that section in the nav does.
watch(
  () => store.activeSection,
  (section) => {
    if (store.open && section && section !== activeSection.value) selectSection(section)
  },
)

watch(
  () => store.open,
  (isOpen) => {
    if (isOpen) {
      // Focus-in is handled by useDialog; here we only resolve which section opens.
      if (store.activeSection) {
        activeSection.value = store.activeSection
      }
      // Report the section that opened, so the URL names it.
      store.activeSection = activeSection.value
      currentGroupKey.value = navGroups.value[0]?.key ?? null
    } else {
      searchQuery.value = ''
      pending.value.clear()
    }
  },
  // Immediate: a settings URL opens the panel before it has mounted.
  { immediate: true },
)
</script>
