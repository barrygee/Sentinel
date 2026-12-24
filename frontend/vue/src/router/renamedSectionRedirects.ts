import type { RouteRecordRaw } from 'vue-router'

/** Sections whose id (and so URL) changed, old id → current id. LAND became COMMS (2026-12-24). */
const RENAMED_SECTIONS: Readonly<Record<string, string>> = { land: 'comms' }

/**
 * Redirects from a renamed section's old URLs, so bookmarks keep working: its
 * map (`/land/`) and its Settings page (`/settings/land`), which vue-router
 * ranks above the `/settings/:section?` parameter route.
 */
export const RENAMED_SECTION_REDIRECTS: RouteRecordRaw[] = Object.entries(RENAMED_SECTIONS).flatMap(
  ([oldId, currentId]) => [
    { path: `/${oldId}/`, redirect: `/${currentId}/` },
    { path: `/settings/${oldId}`, redirect: `/settings/${currentId}` },
  ],
)
