import { defineStore } from 'pinia'
import { ref } from 'vue'
import { notifySettingsChanged } from '@sentinel/shell-api/services/settingsApi'

export const useSettingsStore = defineStore('settings', () => {
  const open = ref(false)
  // Visibility of the settings panel's left navigation rail. Toggled from the
  // footer's side-panel button while the settings panel is open, mirroring how
  // that same button shows/hides the map sidebar elsewhere in the app.
  const sidebarOpen = ref(true)
  const activeSection = ref<string | null>(null)
  const allSettings = ref<Record<string, Record<string, unknown>>>({})
  /**
   * The SDR host Settings › SDR should expand when it next renders, or
   * null. Set by the host markers on the domain maps (`SdrManagerSitesControl`) so
   * "MORE" on a marker lands the operator on that host's own row rather than on
   * the section and a hunt through the list. the host's title row (`RemoteHostHeader`) clears it
   * once it has acted on it, so a later manual visit opens as usual.
   */
  const focusSdrManagerHostId = ref<number | null>(null)
  /**
   * The Settings groups (DATA SOURCES, MAP, LABELS…) the operator has opened,
   * by `groupKey`. Every group starts folded, and folds again each time
   * Settings opens, as its cards do. Here rather than in the panel, so an open
   * group survives the panel remounting while Settings stays open.
   */
  const expandedGroups = ref<string[]>([])

  /** Whether the Settings group `groupKey` is folded. */
  function isGroupCollapsed(groupKey: string): boolean {
    return !expandedGroups.value.includes(groupKey)
  }

  /** Unfold the Settings group `groupKey`, or fold it if it is open. */
  function toggleGroup(groupKey: string): void {
    expandedGroups.value = isGroupCollapsed(groupKey)
      ? [...expandedGroups.value, groupKey]
      : expandedGroups.value.filter((expandedKey) => expandedKey !== groupKey)
  }

  function openPanel(section?: string) {
    // Opening Settings (not moving between its sections) starts every group folded.
    if (!open.value) expandedGroups.value = []
    open.value = true
    if (section) activeSection.value = section
  }

  /** Open the settings panel on SDR with one SDR host expanded. */
  function openSdrManagerHost(hostId: number) {
    focusSdrManagerHostId.value = hostId
    openPanel('sdr')
  }

  /** Forget a pending SDR-host focus, once it has been acted on. */
  function clearSdrManagerHostFocus() {
    focusSdrManagerHostId.value = null
  }

  function closePanel() {
    open.value = false
    document.dispatchEvent(new CustomEvent('settings-panel-closed'))
  }

  function togglePanel() {
    open.value = !open.value
  }

  /** Show/hide the settings panel's left navigation rail. */
  function toggleSidebar() {
    sidebarOpen.value = !sidebarOpen.value
  }

  function setSetting(namespace: string, key: string, value: unknown) {
    if (!allSettings.value[namespace]) allSettings.value[namespace] = {}
    allSettings.value[namespace][key] = value
  }

  function getSetting<T>(namespace: string, key: string, fallback: T): T {
    return (allSettings.value[namespace]?.[key] as T) ?? fallback
  }

  async function loadAll() {
    try {
      const res = await fetch('/api/settings')
      if (res.ok) {
        const data = await res.json()
        allSettings.value = data
      }
    } catch {}
  }

  async function put(namespace: string, key: string, value: unknown) {
    setSetting(namespace, key, value)
    try {
      await fetch(`/api/settings/${namespace}/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      })
      notifySettingsChanged()
    } catch {}
  }

  return {
    open,
    sidebarOpen,
    activeSection,
    allSettings,
    focusSdrManagerHostId,
    expandedGroups,
    isGroupCollapsed,
    toggleGroup,
    openPanel,
    openSdrManagerHost,
    clearSdrManagerHostFocus,
    closePanel,
    togglePanel,
    toggleSidebar,
    setSetting,
    getSetting,
    loadAll,
    put,
  }
})
