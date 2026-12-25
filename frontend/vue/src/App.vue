<template>
  <a class="skip-link" href="#main">Skip to main content</a>

  <AppNavBar>
    <nav id="nav-right" aria-label="Domains">
      <RouterLink
        v-for="[domain, label] in navDomains"
        :key="domain"
        :to="`/${domain}/`"
        class="nav-link"
        :class="{ 'nav-link--unavailable': isSectionUnavailable(domain) }"
        active-class="nav-link--active"
        :data-domain="domain"
        :data-unavailable="isSectionUnavailable(domain) || undefined"
        >{{ label }}</RouterLink
      >
    </nav>
    <button
      id="nav-burger-btn"
      :aria-expanded="menuOpen"
      aria-controls="nav-overlay"
      aria-label="Toggle navigation menu"
      @click="toggleMenu"
    >
      <!-- hamburger / close icon — 19×19 matches the sidebar rail icon size -->
      <svg
        v-if="!menuOpen"
        width="19"
        height="19"
        viewBox="0 0 22 22"
        fill="none"
        aria-hidden="true"
      >
        <line
          x1="2"
          y1="5"
          x2="20"
          y2="5"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        />
        <line
          x1="2"
          y1="11"
          x2="20"
          y2="11"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        />
        <line
          x1="2"
          y1="17"
          x2="20"
          y2="17"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        />
      </svg>
      <svg v-else width="19" height="19" viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <line
          x1="4"
          y1="4"
          x2="18"
          y2="18"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        />
        <line
          x1="18"
          y1="4"
          x2="4"
          y2="18"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </AppNavBar>

  <!-- Mobile fullscreen nav overlay — rendered outside the header so it fills
       the viewport below the nav bar without any stacking context clipping -->
  <nav
    id="nav-overlay"
    :class="{ 'nav-overlay-open': menuOpen }"
    aria-label="Mobile domain navigation"
    @keydown.esc="menuOpen = false"
  >
    <RouterLink
      v-for="[domain, label] in navDomains"
      :key="domain"
      :to="`/${domain}/`"
      class="nav-overlay-link"
      :class="{ 'nav-link--unavailable': isSectionUnavailable(domain) }"
      active-class="nav-overlay-link--active"
      :data-domain="domain"
      :data-unavailable="isSectionUnavailable(domain) || undefined"
      @click="menuOpen = false"
      >{{ label }}</RouterLink
    >
    <button class="nav-overlay-link nav-overlay-settings-btn" @click="openSettings">
      SETTINGS
    </button>
  </nav>

  <main id="main" ref="mainRef" tabindex="-1">
    <RouterView />
  </main>

  <!-- inert while the guide covers the map: its controls are behind the guide,
       and keyboard focus must not wander onto them (WCAG 2.4.11). -->
  <aside class="app-sidebar-region" aria-label="Map controls" :inert="isDocsPage || undefined">
    <MapSidebar ref="sidebarRef" :hide-tabs="isSdrRoute">
      <template #radio>
        <component :is="persistentRadioPane" v-if="persistentRadioPane" />
      </template>
    </MapSidebar>
  </aside>

  <AppFooter
    :sidebar-open="sidebarOpen"
    :active-section-id="activeSectionId"
    :has-right-menu="hasRightSideMenu"
    @toggle-sidebar="sidebarRef?.toggle()"
  />

  <SettingsPanel />

  <!-- App-level screen-reader announcer (WCAG 4.1.3): notifications/alerts change
       the DOM silently for sighted users; these visually-hidden live regions speak
       each new notification. Polite for status, assertive for urgent (emergency). -->
  <div class="sr-only" role="status" aria-live="polite">{{ politeAnnouncement }}</div>
  <div class="sr-only" role="alert" aria-live="assertive">{{ assertiveAnnouncement }}</div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import MapSidebar from '@/components/shared/MapSidebar.vue'
import AppFooter from '@/components/shared/AppFooter.vue'
import AppNavBar from '@/components/shared/AppNavBar.vue'
import SettingsPanel from '@/components/shared/SettingsPanel.vue'
import { getNavEntries, isSectionUnavailable } from '@sentinel/shell-api/shell/sectionRegistry'
import { usePersistentRadioPane } from '@/shell/sectionEngines'
import { useUserLocation } from '@sentinel/map-kit/composables/useUserLocation'
import { useDocumentEvent } from '@sentinel/ui/composables/useDocumentEvent'
import { useRangeRingOrigin } from '@sentinel/map-kit/composables/useRangeRingOrigin'
import { useConfigFileSync } from '@/composables/useConfigFileSync'
import { startBackgroundServices } from '@sentinel/shell-api/shell/backgroundServices'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { useNotificationsStore } from '@sentinel/shell-api/stores/notifications'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import { useOfflineMapsStore } from '@sentinel/shell-api/stores/offlineMaps'
import { isSettingsRoute } from '@/router/settingsRoute'
import { GUIDE_BASE_PATH, isDocsRoute } from '@/router/docsRoute'
import { useSettingsRouteSync } from '@/composables/useSettingsRouteSync'

const route = useRoute()
// Settings is a page of its own (`/settings/<section>`); this keeps the panel
// and its URL in step.
useSettingsRouteSync()
const appStore = useAppStore()
const settingsStore = useSettingsStore()
const { locationUnavailable, start: startGps, hydrateFromConfig } = useUserLocation()
const { hydrateFromConfig: hydrateRingOriginFromConfig } = useRangeRingOrigin()
const notificationsStore = useNotificationsStore()
const offlineMapsStore = useOfflineMapsStore()

// A hand-edit of the live sentinel_config.json refreshes the app's settings in
// place, so every setting it changed is what the UI shows.
useConfigFileSync()

// The location and range-ring origin are read from the config once on mount;
// re-read them whenever the settings change underneath the app (APPLY CHANGES,
// a config upload or file edit), as the page reload that once followed did.
useDocumentEvent('sentinel:config-uploaded', () => {
  void hydrateFromConfig().then(() => hydrateRingOriginFromConfig())
})

onMounted(async () => {
  // Reconcile with the config first: a valid config location seeds the
  // marker, an explicitly-cleared one drops any stale manual override so
  // GPS (started next) can reposition rather than pinning the old marker.
  await hydrateFromConfig()
  // The ring origin follows the operator to another browser the same way the
  // location does; a missing key leaves the local choice alone.
  await hydrateRingOriginFromConfig()
  startGps()
  // Each section's background services (aircraft/overhead and satellite-pass
  // alerts) run independently of the active section, so alerts fire from any
  // page. Sections register them in their section.ts (F7).
  startBackgroundServices()
  // Alerts the server raises (emergency squawks noticed with no Air page
  // open) are pushed as they happen, whichever page is showing.
  notificationsStore.connectStream()
  // Offline-map downloads keep running server-side whether or not Settings is
  // open — fetch status/regions once here so a queued/running job resumes
  // polling from app bootstrap, not only when the Settings panel is mounted.
  void offlineMapsStore.fetchStatus()
  void offlineMapsStore.fetchRegions()
})

// Surface the "no location available" state as a single app-wide alerts-panel
// notification (consistent across Air/Space/SDR — App.vue is always mounted).
// Added when geolocation can't provide a fix and none is set; auto-dismissed
// the moment a location is obtained (right-click, Settings, or a GPS fix).
let _locNotifId: string | null = null
watch(
  locationUnavailable,
  (unavailable) => {
    if (unavailable && !_locNotifId) {
      _locNotifId = notificationsStore.add({
        type: 'system',
        title: 'LOCATION UNAVAILABLE',
        detail:
          'No location is set and the browser could not provide one. Right-click the map to set a location, or enable location access.',
      })
    } else if (!unavailable && _locNotifId) {
      notificationsStore.dismiss(_locNotifId)
      _locNotifId = null
    }
  },
  { immediate: true },
)

// Screen-reader announcer: mirror each new notification into the polite or
// assertive live region above. Driven by the store's `liveAnnouncement` signal,
// which only fires for newly-added notifications (not reloaded-from-storage).
const politeAnnouncement = ref('')
const assertiveAnnouncement = ref('')
watch(
  () => notificationsStore.liveAnnouncement,
  (announcement) => {
    if (!announcement) return
    if (announcement.assertive) {
      assertiveAnnouncement.value = announcement.message
    } else {
      politeAnnouncement.value = announcement.message
    }
  },
)

useDocumentEvent('air-open-search', () => sidebarRef.value?.switchTab('search'))
useDocumentEvent('open-space-search', () => sidebarRef.value?.switchTab('search'))
// Clicking an APRS station on the Comms map opens its details in the FILTER pane
// (CommsFilter expands the matching row).
useDocumentEvent('aprs-station-selected', () => sidebarRef.value?.switchTab('search'))
useDocumentEvent('comms-open-repeater', () => sidebarRef.value?.switchTab('search'))
useDocumentEvent('sea-open-vessel', () => sidebarRef.value?.switchTab('search'))
// A section is about to show something on a map the sidebar covers (a phone).
useDocumentEvent('sentinel:hide-sidebar', () => sidebarRef.value?.hide())
useDocumentEvent('sea-open-port', () => sidebarRef.value?.switchTab('search'))

const menuOpen = ref(false)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function openSettings() {
  menuOpen.value = false
  settingsStore.openPanel()
}

// Reflect overlay state on body so CSS can hide the footer settings button
// while the menu is open (it moves into the overlay at mobile sizes).
watch(menuOpen, (open) => {
  if (open) {
    document.body.setAttribute('data-nav-open', '')
  } else {
    document.body.removeAttribute('data-nav-open')
  }
})

// Close mobile nav overlay on route change
watch(
  () => route.path,
  () => {
    menuOpen.value = false
  },
)

const isSdrRoute = computed(() => route.path.startsWith('/sdr'))
const isDocsPage = computed(() => isDocsRoute(route))
// The section on screen (each section route carries its id as `meta.domain`),
// for the footer's registered items.
const activeSectionId = computed(() => (route.meta.domain as string | undefined) ?? '')

// Air, Space and Sea render a right-edge controls rail (#side-menu /
// #space-side-menu / #sea-side-menu); the footer's side-menu toggle keys off this.
const hasRightSideMenu = computed(
  () =>
    route.path.startsWith('/air') ||
    route.path.startsWith('/space') ||
    route.path.startsWith('/sea'),
)

watch(isSdrRoute, (isSdr) => {
  if (isSdr) {
    sidebarRef.value?.openRadioTab()
  } else {
    sidebarRef.value?.closeRadioTab()
  }
})

const sidebarRef = ref<InstanceType<typeof MapSidebar> | null>(null)

const sidebarOpen = computed(() => sidebarRef.value?.open ?? false)

// Nav entries come from the section registry (populated by main.ts loading
// the sections before the app mounts) rather than being hard-coded here — see
// docs/plans/section-containers.md §1.3 (F1, F11). The persistent radio pane
// is the SDR engine: usually loaded before mount, but it may arrive later, so
// it is a ref and the slot fills in when it does (§3.5).
const ALL_NAV_DOMAINS = getNavEntries()
const persistentRadioPane = usePersistentRadioPane()

const navDomains = computed(() =>
  ALL_NAV_DOMAINS.filter(([d]) => appStore.enabledDomains.includes(d)),
)

// The routed view container. Focus moves here on navigation so screen-reader
// and keyboard users land on the new view rather than staying on the old one.
const mainRef = ref<HTMLElement | null>(null)

/** Per-view document title (WCAG 2.4.2): "SENTINEL — AIR" etc., or "SENTINEL". */
function titleForPath(path: string): string {
  const segment = path.split('/').filter(Boolean)[0] ?? ''
  if (segment === 'settings') return 'SENTINEL — SETTINGS'
  // The guide sets its own, more specific title (with the open tab) once shown.
  if (segment === GUIDE_BASE_PATH.slice(1)) return 'SENTINEL — GETTING STARTED'
  const entry = ALL_NAV_DOMAINS.find(([domain]) => domain === segment)
  return entry ? `SENTINEL — ${entry[1]}` : 'SENTINEL'
}

// Announce SPA navigation to assistive tech: set the page title immediately, and
// on an actual route change (not the initial load) move focus to the main region
// so the change isn't silent. WCAG 2.4.2 Page Titled / 2.4.3 Focus Order.
watch(
  () => route.path,
  (path, previousPath) => {
    document.title = titleForPath(path)
    // The Settings page is the Settings panel, a dialog that takes focus
    // itself; moving it to the (empty) main region would pull it out again.
    // The guide likewise focuses its own heading.
    if (previousPath !== undefined && !isSettingsRoute(route) && !isDocsRoute(route)) {
      nextTick(() => mainRef.value?.focus())
    }
  },
  { immediate: true },
)
</script>

<style scoped>
/* Section links, right side of the nav bar. */
#nav-right {
  display: flex;
  align-items: center;
  gap: 32px;
}

/* Domain navigation link (AIR / SPACE / SEA / COMMS). White in every state
   (21:1 on the black nav bar — well clear of AA); hover previews the accent,
   and the ACTIVE domain is marked by a subtle accent dot centred beneath the
   text rather than a text-colour change. */
.nav-link {
  position: relative; /* anchors the active dot */
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  text-decoration: none;
  color: var(--rail-ink);
  transition: color 0.2s;
}

.nav-link:hover {
  color: var(--color-accent);
}

/* The current page needs no accent preview, so its text stays white on hover. */
.nav-link--active,
.nav-link--active:hover {
  color: var(--rail-ink);
}

/* The active-domain dot. left compensates for the trailing 0.2em
   letter-spacing so the dot sits under the label's optical centre. */
.nav-link--active::after {
  content: '';
  position: absolute;
  top: calc(100% + 4px);
  left: calc(50% - 0.1em);
  transform: translateX(-50%);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--color-accent);
}

/* A section whose code could not be loaded (plan §3.5). Struck through rather
   than dimmed, so the label keeps its contrast; its route explains why. */
.nav-link--unavailable {
  text-decoration: line-through;
}

/* Menu button: hidden on desktop, replaces the section links on phones. */
#nav-burger-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  color: rgba(var(--rail-ink-rgb), 0.8);
  flex-shrink: 0;
  transition: color 0.2s;
}

#nav-burger-btn:hover {
  color: var(--rail-ink);
}

/* Full-screen phone menu. It sits above everything (settings panel is 10000,
   nav bar is 10001) so no other layer bleeds through when open. A plain dark
   ground, no contour texture, so the links read cleanly. */
#nav-overlay {
  display: none;
  position: fixed;
  top: var(--nav-height);
  bottom: var(--footer-height);
  left: 0;
  right: 0;
  background-color: var(--canvas);
  z-index: 10002;
  flex-direction: column;
  align-items: stretch;
  overflow-y: auto;
  padding: 8px 0;
}

#nav-overlay.nav-overlay-open {
  display: flex;
}

.nav-overlay-link {
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  text-decoration: none;
  color: var(--ink-strong);
  padding: 18px 24px;
  transition:
    color 0.15s,
    background 0.15s;
  display: block;
  text-align: center;
}

.nav-overlay-link:hover {
  color: var(--ink-strong);
  background: rgba(var(--ink-rgb), 0.04);
}

/* Active domain in the menu: same treatment as the header links — white text
   with a subtle accent dot centred beneath (see .nav-link--active). */
.nav-overlay-link--active,
.nav-overlay-link--active:hover {
  color: var(--ink-strong);
  position: relative;
}

.nav-overlay-link--active::after {
  content: '';
  position: absolute;
  bottom: 10px;
  left: calc(50% - 0.1em);
  transform: translateX(-50%);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--color-accent);
}

/* The menu's SETTINGS button drops its button chrome so it matches the links. */
.nav-overlay-settings-btn {
  background: none;
  border: none;
  cursor: pointer;
  width: 100%;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
}

@media (max-width: 1024px) {
  #nav-right {
    gap: 20px;
  }
}

@media (max-width: 768px) {
  #nav-right {
    display: none;
  }

  #nav-burger-btn {
    display: flex;
  }
}
</style>
