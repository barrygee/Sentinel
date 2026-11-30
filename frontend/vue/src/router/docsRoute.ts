import { reactive } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

/**
 * The getting-started guide's URLs (`/docs/<guide>`): like Settings, the guide
 * page leaves the section you were on (its view unmounts; the SDR engine,
 * outside the routed view, plays on) and closing it returns there. Unlike
 * Settings it is an ordinary routed view rather than a modal panel, because it
 * is a document to read.
 */

/** Name of the `/docs/:guide(.*)?` route. */
export const DOCS_ROUTE_NAME = 'doc'

/** True while a `/docs/...` URL is active. */
export function isDocsRoute(route: Pick<RouteLocationNormalized, 'name'>): boolean {
  return route.name === DOCS_ROUTE_NAME
}

/** The guide a docs route names (`sdr-manager-only`), empty for plain `/docs/`. */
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
