import { createRouter, createWebHistory, type Router } from 'vue-router'
import { getSettingsSections } from '@sentinel/shell-api/shell/settingsRegistry'
import {
  SETTINGS_ROUTE_NAME,
  isSettingsRoute,
  settingsReturn,
  settingsSectionOf,
} from './settingsRoute'
import {
  DOCS_ROUTE_NAME,
  GUIDE_ROUTE_PATH,
  LEGACY_GUIDE_REDIRECT,
  docsReturn,
  isDocsRoute,
} from './docsRoute'

/**
 * The router for SDR Manager-only mode (ADR 0007): the Settings page and the
 * getting-started guide. There are no section routes, so every other URL —
 * `/`, an old `/air/` bookmark, a Settings section no remote registered —
 * lands on `landingPath` (core's, normally `/settings/sdr-manager`).
 */
export function createSdrManagerOnlyRouter(landingPath: string): Router {
  // Closing Settings (the panel's route sync) goes back to the landing page,
  // which is Settings again: the panel is the whole app here.
  settingsReturn.reset()
  settingsReturn.path = landingPath
  // Closing the guide returns to the Settings page it was opened from.
  docsReturn.reset()
  docsReturn.path = landingPath

  const router = createRouter({
    history: createWebHistory(),
    routes: [
      { path: '/settings/:section?', name: SETTINGS_ROUTE_NAME, component: { render: () => null } },
      // Rendered by the shell itself (pinned, no footer), not a RouterView.
      { path: GUIDE_ROUTE_PATH, name: DOCS_ROUTE_NAME, component: { render: () => null } },
      LEGACY_GUIDE_REDIRECT,
      { path: '/:pathMatch(.*)*', redirect: landingPath },
    ],
  })

  router.beforeEach((to, from) => {
    if (isDocsRoute(to) && !isDocsRoute(from)) {
      const opener = document.activeElement
      docsReturn.opener = opener instanceof HTMLElement && opener !== document.body ? opener : null
    }
    if (!isSettingsRoute(to)) return
    const section = settingsSectionOf(to)
    const offered = getSettingsSections().some((candidate) => candidate.key === section)
    if (!offered && to.path !== landingPath) return landingPath
  })

  router.afterEach((to) => {
    if (isSettingsRoute(to)) docsReturn.path = to.fullPath
  })

  return router
}
