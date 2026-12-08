/**
 * Where each part of Settings › App Settings sits (`SettingItem.position`).
 *
 * Core registers App Settings' own cards (`frontend/vue`'s appSettings.ts) and
 * sdr-manager-local adds this machine's, in whatever order the remotes load,
 * so the page's order is pinned here rather than left to registration order.
 * SDR Manager-only mode shows the same groups on its one page, Settings › SDR
 * Manager, under this machine's SDRs (`thisMachineSdrs`, first).
 *
 * - `thisMachineSdrs` — SDR Manager-only mode's SDR list (DEVICES).
 * - `ownGroups` — core's cards from GENERAL down to MAP (the default, 0).
 * - `password` … `hotspot` — the ACCESS group, in that order.
 * - `backup` — core's CONFIGURATION cards; `backupExtras` — this machine's SDR
 *   Manager settings file, straight after them.
 */
export const APP_SETTINGS_POSITIONS = {
  thisMachineSdrs: -10,
  ownGroups: 0,
  password: 10,
  allowedSentinels: 11,
  secureConnection: 12,
  hotspot: 13,
  backup: 20,
  backupExtras: 21,
} as const

/**
 * The group headings App Settings' cards share across services. A card that
 * names the same heading as the card above it joins that group, so every card
 * in a group names it (a group then still gets its heading when the cards
 * above it are absent, as in SDR Manager-only mode).
 */
export const APP_SETTINGS_GROUPS = {
  nameAndLocation: 'NAME & LOCATION',
  access: 'ACCESS',
  backup: 'CONFIGURATION',
} as const
