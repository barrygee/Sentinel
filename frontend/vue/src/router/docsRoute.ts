import { reactive } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

/**
 * The getting-started guide's URLs (`/getting-started/<guide>`): like Settings, the guide
 * page leaves the section you were on (its view unmounts; the SDR engine,
 * outside the routed view, plays on) and closing it returns there. Unlike
 * Settings it is an ordinary routed view rather than a modal panel, because it
 * is a document to read.
 */

/** Where the guide lives: `/getting-started/<guide>`. */
export const GUIDE_BASE_PATH = '/getting-started'

/** The guide's route path; the parameter is optional so `/getting-started` works too. */
export const GUIDE_ROUTE_PATH = `${GUIDE_BASE_PATH}/:guide(.*)?`

/**
 * The guide's old home, `/docs/<guide>`: redirected to the same guide under
 * `GUIDE_BASE_PATH`, so bookmarks and links to it keep working.
 */
export const LEGACY_GUIDE_REDIRECT = {
  path: '/docs/:guide(.*)?',
  redirect: (to: Pick<RouteLocationNormalized, 'params' | 'query' | 'hash'>) => ({
    path: `${GUIDE_BASE_PATH}/${guideParamOf(to)}`,
    query: to.query,
    hash: to.hash,
  }),
}

/** Name of the guide's route. */
export const DOCS_ROUTE_NAME = 'doc'

/** True while a guide URL is active. */
export function isDocsRoute(route: Pick<RouteLocationNormalized, 'name'>): boolean {
  return route.name === DOCS_ROUTE_NAME
}

/** The guide a docs route names (`sdr-manager-only`), empty for plain `/getting-started/`. */
export function guideParamOf(route: Pick<RouteLocationNormalized, 'params'>): string {
  const param = route.params.guide
  return typeof param === 'string' ? param : ''
}

/**
 * Where closing the guide returns to: the last page visited that was not a
 * guide page — a section, or the `/settings/<section>` page it was opened from
 * (so closing the guide lands back in Settings, and closing Settings then lands
 * on the map). When the guide was the first thing opened, the router fills in
 * the first enabled section.
 */
export const docsReturn = reactive({
  path: null as string | null,
  /** The control that opened the guide, so closing can hand focus back to it. */
  opener: null as HTMLElement | null,
  /** Forget it (a new router starts with nowhere to return to). */
  reset(): void {
    docsReturn.path = null
    docsReturn.opener = null
  },
})
