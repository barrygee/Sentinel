import { getActivePinia } from 'pinia'
import { registerSection } from '@sentinel/shell-api/shell/sectionRegistry'
import { assertHostPinia, type ShellContext } from '@sentinel/shell-api/shell/shellContext'
import { registerSettingsHydrator } from '@sentinel/shell-api/shell/settingsHydration'
import { registerSidebarFilterSubTabs } from '@sentinel/shell-api/shell/sidebarRegistry'
import CommsView from './CommsView.vue'
import { commsSidebarFilter } from './commsSidebarFilter'
import { registerCommsSettings } from './settings'
import { hydrateCommsFromSettings } from './commsSettingsHydration'

/**
 * Registers the COMMS section with the shell (route + nav entry).
 *
 * The section's `./register` entry: the shell calls it once at boot, statically
 * in dev and tests and through Module Federation in the built app
 * (docs/plans/section-containers.md §3.6).
 */
export default function register(shell: ShellContext): void {
  assertHostPinia(shell, getActivePinia(), 'comms')

  // Its Settings nav entry and items (F3).
  registerCommsSettings()

  registerSection({
    id: 'comms',
    label: 'COMMS',
    navOrder: 40,
    enabledByDefault: true,
    route: { path: '/comms/', component: CommsView },
  })

  // FILTER rail sub-tabs (F2).
  registerSidebarFilterSubTabs('comms', commsSidebarFilter)

  // Applies its stored settings to its stores at boot, before the first render (F1).
  registerSettingsHydrator('comms', hydrateCommsFromSettings)
}
