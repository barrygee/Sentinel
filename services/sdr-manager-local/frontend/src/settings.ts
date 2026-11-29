import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import { SDR_MANAGER_SETTINGS_SECTION } from '@sentinel/shell-api/shell/sdrManagerSettingsSection'
import { SDR_SETTINGS_SECTION } from '@sentinel/shell-api/shell/sdrSettingsSection'
import {
  APP_SETTINGS_GROUPS,
  APP_SETTINGS_POSITIONS,
} from '@sentinel/shell-api/shell/appSettingsSection'
import type { AppMode } from '@sentinel/shell-api/types/appMode'
import type { SettingItem } from '@sentinel/shell-api/types/settings'
import ConsolePasswordControl from './components/auth/ConsolePasswordControl.vue'
import ConfigTransferControl from './components/config/ConfigTransferControl.vue'
import LocalDevicesControl from './components/devices/LocalDevicesControl.vue'
import HotspotControl from './components/hotspot/HotspotControl.vue'
import PrivateAccessControl from './components/privateAccess/PrivateAccessControl.vue'
import { useLocalAuthStore } from './stores/localAuthStore'
import { setSettingsPlacement } from './utils/settingsPlacement'

/** Core's App Settings section (frontend/vue's appSettings.ts registers it). */
const APP_SETTINGS_SECTION_KEY = 'app'
const APP_SETTINGS_SECTION_LABEL = 'App Settings'
const DEVICES_GROUP = 'DEVICES'
const DEVICES_LABEL = 'SDRs on This Machine'
const PASSWORD_LABEL = 'SDR Manager Password'

/** The password card's folded state: whether one is set, and whether this browser is in. */
function passwordSummary(): string {
  const auth = useLocalAuthStore()
  if (!auth.loaded) return ''
  if (!auth.passwordSet) return 'Not set'
  return auth.mustSignIn ? 'Set · signed out' : 'Set · signed in'
}

/**
 * sdr-manager-local's settings: this machine's RTL-SDRs, its password, the
 * Sentinels allowed its private SDRs, its Wi-Fi hotspot and its settings file.
 *
 * They sit with core's cards in the groups users look for — ACCESS (password,
 * allowed Sentinels, core's Secure Connection, hotspot) and BACKUP (core's
 * Export All and Sentinel Settings File, then this file) — wherever those are:
 * App Settings in the full app, the one Settings › SDR Manager page in SDR
 * Manager-only mode. The hotspot is only offered in SDR Manager-only mode: it
 * is for a field Pi with no other network, not a desktop Sentinel.
 *
 * The SDRs themselves stay with the radios: the full app lists them in
 * Settings › SDR's SENTINEL HOSTS › This machine (the `thisMachineSdrs`
 * capability); SDR Manager-only mode lists them first on its page, with the
 * sign-in form.
 */
export function registerSdrManagerLocalSettings(appMode: AppMode = 'full'): void {
  const sdrManagerOnly = appMode === 'sdr-manager-local-only'
  const section = sdrManagerOnly ? SDR_MANAGER_SETTINGS_SECTION : SDR_SETTINGS_SECTION
  registerSettingsSection({ ...section })
  // Where the password-protected cards send a signed-out user: the SDR list
  // heads SDR Manager-only mode's page; the full app's App Settings has no SDR
  // list, so its password card signs in. Core's Location card shares SDR
  // Manager-only mode's page too.
  setSettingsPlacement({
    signInPlace: sdrManagerOnly ? DEVICES_LABEL : PASSWORD_LABEL,
    locationOnSamePage: sdrManagerOnly,
  })
  // The page this remote's other cards go on.
  const pageFields = sdrManagerOnly
    ? { section: section.key, sectionLabel: section.label }
    : { section: APP_SETTINGS_SECTION_KEY, sectionLabel: APP_SETTINGS_SECTION_LABEL }
  const accessFields = { ...pageFields, groupLabel: APP_SETTINGS_GROUPS.access } as const
  const modeOnlyCards: SettingItem[] = sdrManagerOnly
    ? [
        {
          ...pageFields,
          position: APP_SETTINGS_POSITIONS.thisMachineSdrs,
          groupLabel: DEVICES_GROUP,
          id: 'sdr-manager-local-devices',
          label: DEVICES_LABEL,
          desc: '',
          searchTerms:
            'rtl-sdr dongle usb this machine local devices port stream serial flash eeprom forget sdr manager sign in',
          control: {
            component: LocalDevicesControl,
            emits: ['stage'],
            layout: 'full',
            naturalHeight: true,
          },
        },
        {
          ...accessFields,
          position: APP_SETTINGS_POSITIONS.hotspot,
          id: 'sdr-manager-local-hotspot',
          label: 'Hotspot',
          desc: 'A Wi-Fi network this machine offers, so a phone or laptop can reach Sentinel where there is no other network.',
          searchTerms: 'hotspot wifi wi-fi access point ap network ssid off grid field sdr manager',
          control: {
            component: HotspotControl,
            layout: 'full',
            naturalHeight: true,
            collapsible: {},
          },
        },
      ]
    : []
  const items: SettingItem[] = [
    ...modeOnlyCards,
    {
      ...accessFields,
      position: APP_SETTINGS_POSITIONS.password,
      // The id stays for old links.
      id: 'sdr-manager-local-console-password',
      label: PASSWORD_LABEL,
      desc: 'Needed to change this machine’s SDRs, here or from another Sentinel.',
      searchTerms: 'console password sign in sign out login security sdr manager',
      control: {
        component: ConsolePasswordControl,
        props: { signInHere: !sdrManagerOnly },
        layout: 'half',
        naturalHeight: true,
        // Open while there is no password (setting one is what needs doing),
        // and while signed out where this card is the place to sign in.
        collapsible: {
          openWhen: () => {
            const auth = useLocalAuthStore()
            return auth.isUnprotected || (!sdrManagerOnly && auth.mustSignIn)
          },
          summary: passwordSummary,
        },
      },
    },
    {
      ...accessFields,
      position: APP_SETTINGS_POSITIONS.allowedSentinels,
      // The id stays for old links.
      id: 'sdr-manager-local-private-access',
      label: 'Allowed Sentinels',
      desc: 'Other Sentinels that may use the SDRs you mark Private.',
      searchTerms:
        'private access whitelist allow list allowed ip address sentinel security sdr manager',
      control: {
        component: PrivateAccessControl,
        layout: 'half',
        naturalHeight: true,
        collapsible: {},
      },
    },
    {
      ...pageFields,
      groupLabel: APP_SETTINGS_GROUPS.backup,
      position: APP_SETTINGS_POSITIONS.backupExtras,
      // The id stays for old links.
      id: 'sdr-manager-local-configuration',
      label: 'SDR Manager Settings File',
      // The file carries the hotspot either way; it is only named where offered.
      desc: sdrManagerOnly
        ? 'This machine’s SDR names, ports and tuning, and its hotspot: edit them, download them, or load a file to set this machine up like another.'
        : 'This machine’s SDR names, ports and tuning: edit them, download them, or load a file to set this machine up like another.',
      searchTerms:
        'configuration config export import backup restore file json sdr manager this machine sdr-manager-local-config',
      control: {
        component: ConfigTransferControl,
        // Its inline JSON editor stages an import for APPLY CHANGES.
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
        collapsible: {},
      },
    },
  ]
  registerSettingItems(items)
}
