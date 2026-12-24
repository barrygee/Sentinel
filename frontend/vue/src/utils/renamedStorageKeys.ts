/**
 * Carries a renamed section's browser-only choices (its grid, rings, filter
 * text…) over to the section's current localStorage keys. The stored settings
 * are moved by the backend (`migrate_renamed_namespaces()` in `backend/database.py`).
 */

/** Key prefixes that changed, old → current. LAND became COMMS (2026-12-24). */
const RENAMED_STORAGE_PREFIXES: Readonly<Record<string, string>> = {
  sentinel_land_: 'sentinel_comms_',
}

/**
 * Every key in localStorage, read up front so moving keys can't disturb the walk.
 * The casts are safe: every index below `length` has a key, and each has a value.
 */
function storedKeys(): string[] {
  return Array.from(
    { length: localStorage.length },
    (_, index) => localStorage.key(index) as string,
  )
}

/**
 * Move every key under an old prefix to its current one; a value already under
 * the current key wins.
 *
 * Call once at startup, after `clearRemovedStorageKeys` and before any store
 * reads its keys. Safe to repeat, and safe where storage is blocked: the
 * choices then just start at their defaults.
 */
export function moveRenamedStorageKeys(): void {
  try {
    for (const [oldPrefix, currentPrefix] of Object.entries(RENAMED_STORAGE_PREFIXES)) {
      const oldKeys = storedKeys().filter((key) => key.startsWith(oldPrefix))
      for (const oldKey of oldKeys) {
        const currentKey = currentPrefix + oldKey.slice(oldPrefix.length)
        if (localStorage.getItem(currentKey) === null) {
          localStorage.setItem(currentKey, localStorage.getItem(oldKey) as string)
        }
        localStorage.removeItem(oldKey)
      }
    }
  } catch {
    /* storage blocked — nothing to carry over */
  }
}
