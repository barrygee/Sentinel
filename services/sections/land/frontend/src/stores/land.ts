import { isAprsCategory, matchesAprsCategory, type AprsCategory } from '../utils/aprsCategory'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { usePersistedObject, usePersistedRef } from '@sentinel/shell-api/stores/_persist'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import {
  DEFAULT_APRS_RANGE_KM,
  DEFAULT_REFRESH_INTERVAL_S,
  OFFGRID_REFRESH_INTERVAL_S,
  refreshIntervalInForce,
} from '../constants/aprsIs'
import { readAprsSource } from '../composables/aprsSource'

/** What Land's APRS source is doing (`feed.status` from the backend's APRS-IS feed). */
export type AprsFeedStatus =
  | 'disabled'
  | 'offgrid'
  | 'no-receiver'
  | 'no-location'
  | 'invalid-config'
  | 'connecting'
  | 'live'
  | 'reconnecting'

/**
 * Where Land's APRS traffic comes from and how that source is doing, as the
 * stations snapshot reports it: APRS-IS online, the designated SDR off grid.
 * Never carries a passcode (there is none: the login is read-only).
 */
export interface AprsFeedInfo {
  mode: 'online' | 'offgrid'
  source: 'aprs-is' | 'sdr'
  status: AprsFeedStatus
  /** Why the feed can't connect, or why the last connection ended. */
  error: string | null
  /** `host:port` connected to, while online and configured. */
  server: string | null
  /** The APRS-IS server's own name, from its login reply. */
  serverName: string | null
  /** The name logged in as (the callsign, or the generated read-only name). */
  login: string | null
  rangeKm: number | null
  connectedAt: number | null
  lastPacketAt: number | null
  packets: number
  reconnectAttempt: number
  nextAttemptAt: number | null
}

/** How the off-grid KISS TNC connection is doing (the snapshot's `kiss`). */
export interface AprsKissInfo {
  status: 'disabled' | 'invalid-config' | 'connecting' | 'live' | 'reconnecting'
  /** Why the TNC can't be used, or why the last connection ended. */
  error: string | null
  /** `host:port` connected to, while one is set and off grid. */
  server: string | null
  connectedAt: number | null
  lastPacketAt: number | null
  packets: number
  reconnectAttempt: number
  nextAttemptAt: number | null
}

/** True for a snapshot `kiss` object the map can rely on (a status present). */
export function isAprsKissInfo(value: unknown): value is AprsKissInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).status === 'string'
  )
}

/** True for a snapshot `feed` object the map can rely on (mode and status present). */
export function isAprsFeedInfo(value: unknown): value is AprsFeedInfo {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    (candidate.mode === 'online' || candidate.mode === 'offgrid') &&
    typeof candidate.status === 'string'
  )
}

/**
 * What a plotted APRS entry is: a station beaconing its own position, or an
 * object or item — an event, net or landmark a station places on the map,
 * known by its name rather than a callsign.
 */
export type AprsEntryKind = 'station' | 'object' | 'item'

/**
 * A weather station's last readings, metric as the decoder converts them.
 * Every field is optional: a station sends only the sensors it has.
 */
export interface AprsWeather {
  /** Degrees Celsius. */
  temperature?: number
  /** Relative humidity, percent. */
  humidity?: number
  /** Barometric pressure, hPa. */
  pressure?: number
  /** Degrees true the wind blows from. */
  wind_direction?: number
  /** Sustained wind, m/s. */
  wind_speed?: number
  /** Peak gust, m/s. */
  wind_gust?: number
  /** Rain in the last hour, mm. */
  rain_1h?: number
  /** Rain in the last 24 hours, mm. */
  rain_24h?: number
  /** Rain since local midnight, mm. */
  rain_since_midnight?: number
  /** Snow in the last 24 hours, mm. */
  snow?: number
  /** Solar radiation, W/m². */
  luminosity?: number
}

/** One analogue telemetry channel, already scaled and named by the station's definitions. */
export interface AprsTelemetryAnalog {
  name: string
  value: number
  unit: string | null
}

/** One digital telemetry bit: `active` when it matches the station's defined sense. */
export interface AprsTelemetryDigital {
  name: string
  active: boolean
  /** The station's word for the active state, e.g. "OPEN". */
  label: string | null
}

/** A station's last telemetry report, labelled by its PARM/UNIT/EQNS/BITS definitions. */
export interface AprsTelemetry {
  sequence: string | null
  /** The project title from the station's BITS definition. */
  title: string | null
  analog: AprsTelemetryAnalog[]
  digital: AprsTelemetryDigital[]
}

/**
 * One plotted APRS entry: a station's latest fix (GET /api/land/aprs/stations
 * `stations`), or an object/item (`objects`) shaped the same way so the map
 * and the FILTER pane handle both alike. An object's `callsign` is its name.
 */
export interface AprsStation {
  callsign: string
  latitude: number
  longitude: number
  symbol: string | null
  comment: string | null
  course: number | null
  speed: number | null
  altitude: number | null
  path: string | null
  raw: string | null
  last_heard_ms: number
  kind: AprsEntryKind
  /** Callsign of the station that placed an object or item; null for a station. */
  owner: string | null
  weather: AprsWeather | null
  weather_ms: number | null
  telemetry: AprsTelemetry | null
  telemetry_ms: number | null
}

/** An object or item as GET /api/land/aprs/stations returns it (`objects`). */
export interface AprsObjectReport {
  name: string
  kind: 'object' | 'item'
  owner: string
  latitude: number
  longitude: number
  symbol: string | null
  comment: string | null
  course: number | null
  speed: number | null
  altitude: number | null
  path: string | null
  raw: string | null
  last_heard_ms: number
}

/** What an APRS message row is. Bulletins and announcements go to everyone. */
export type AprsMessageKind = 'message' | 'bulletin' | 'group-bulletin' | 'announcement'

/** A heard message, bulletin or announcement (GET /api/land/aprs/stations `messages`). */
export interface AprsMessage {
  id: number
  kind: AprsMessageKind
  sender: string
  /** Who a message is for; null for bulletins and announcements. */
  addressee: string | null
  message_id: string | null
  /** Bulletin line id, e.g. "1" of BLN1, or the announcement letter. */
  bulletin_id: string | null
  /** A group bulletin's group, e.g. "WX". */
  bulletin_group: string | null
  text: string
  /** Whether the addressee's acknowledgement has been heard. */
  acknowledged: boolean
  path: string | null
  raw: string | null
  first_heard_ms: number
  last_heard_ms: number
}

/** A station from the API, which leaves out the fields only objects use. */
type AprsStationReport = Omit<AprsStation, 'kind' | 'owner'>

/**
 * The stations and objects as one plotted list. Stations first: an object
 * whose name is a heard station's callsign is left out, since the two would
 * share a marker and a FILTER row (names and callsigns share one namespace on
 * the map, and on air the clash is rare).
 */
export function plottedEntries(
  stations: AprsStationReport[],
  objects: AprsObjectReport[],
): AprsStation[] {
  const plotted: AprsStation[] = stations.map((station) => ({
    ...station,
    kind: 'station',
    owner: null,
  }))
  const taken = new Set(plotted.map((station) => station.callsign))
  for (const object of objects) {
    if (taken.has(object.name)) continue
    taken.add(object.name)
    const { name, ...fields } = object
    plotted.push({
      ...fields,
      callsign: name,
      weather: null,
      weather_ms: null,
      telemetry: null,
      telemetry_ms: null,
    })
  }
  return plotted
}

/**
 * Which fields a station's map label shows. Every field an APRS position report
 * can carry is switchable, as are the fields only some entry types carry
 * (weather, object/item, telemetry), which show on just those entries. Mirrors
 * the Air domain's per-aircraft label fields — the map stays readable at
 * density because the operator decides what matters.
 */
export interface AprsLabelFieldMap {
  time: boolean
  callsign: boolean
  /** The station's icon in the label's leading well (symbol glyph, or the
   *  course arrow when the station reports one). */
  symbol: boolean
  /** The symbol's name as a text chip, e.g. "CAR" — independent of the icon. */
  symbolText: boolean
  latitude: boolean
  longitude: boolean
  course: boolean
  speed: boolean
  altitude: boolean
  path: boolean
  comment: boolean
  /* Fields only some entry types carry: shown on the entries that have them. */
  /** A weather station's temperature. */
  weatherTemperature: boolean
  /** A weather station's relative humidity. */
  weatherHumidity: boolean
  /** A weather station's barometric pressure. */
  weatherPressure: boolean
  /** Where the wind blows from and how hard. */
  weatherWind: boolean
  /** The peak gust. */
  weatherGust: boolean
  /** Rain in the last hour. */
  weatherRain: boolean
  /** Which station placed an object or item. */
  owner: boolean
  /** A station's analogue telemetry readings. */
  telemetry: boolean
}

/** A valid key of {@link AprsLabelFieldMap}. */
export type AprsLabelField = keyof AprsLabelFieldMap

/**
 * The Land map's data layers. Exactly one is drawn at a time — chosen from the
 * sidebar's tabs beneath FILTER, or Settings › LAND › Map Layers — because each
 * layer is hundreds to thousands of DOM markers and stacking them buries the
 * map. Order is the fallback priority when a saved config lists several.
 */
export const LAND_LAYERS = ['aprs', 'repeaters'] as const
export type LandLayer = (typeof LAND_LAYERS)[number]

export function isLandLayer(value: unknown): value is LandLayer {
  return (LAND_LAYERS as readonly unknown[]).includes(value)
}

const LS_APRS_LABEL_FIELDS_KEY = 'aprsLabelFields_v1'

/** Icon + callsign only, matching what the map showed before the fields were
 *  switchable — an upgrade never changes what an existing user sees. */
const DEFAULT_APRS_LABEL_FIELDS: AprsLabelFieldMap = {
  time: false,
  callsign: true,
  symbol: true,
  symbolText: false,
  latitude: false,
  longitude: false,
  course: false,
  speed: false,
  altitude: false,
  path: false,
  comment: false,
  weatherTemperature: false,
  weatherHumidity: false,
  weatherPressure: false,
  weatherWind: false,
  weatherGust: false,
  weatherRain: false,
  owner: false,
  telemetry: false,
}

/**
 * Land domain store — holds the APRS stations plotted on the Land map.
 *
 * Stations are populated server-side, from APRS-IS online or the APRS decode
 * ingest path off grid, and exposed as a snapshot the map polls (mirroring the
 * ADS-B cache→REST delivery model); the live waterfall panels use the SDR
 * decode WebSocket separately. Polling is
 * ref-counted so the map view can start it on mount and stop it on unmount
 * without clobbering another consumer.
 */
/** Fallback retention shown in Settings until the DB value hydrates (minutes). */
const DEFAULT_APRS_RETENTION_MINUTES = 5
/**
 * Fallback APRS channel shown in Settings until the DB value hydrates (MHz).
 * 144.800 is the 2 m APRS channel in Europe/UK; mirrors the backend's
 * `aprs_channel_hz` default.
 */
const DEFAULT_APRS_CHANNEL_MHZ = 144.8

export const useLandStore = defineStore('land', () => {
  // Every plotted entry — stations and objects alike (see `plottedEntries`).
  const aprsStations = ref<AprsStation[]>([])
  // Messages and bulletins heard, newest first. Not plotted: they carry no position.
  const aprsMessages = ref<AprsMessage[]>([])

  // How long a heard station is retained on the map (minutes). Backend-enforced;
  // this mirror exists only so the Settings control can read/edit it.
  const aprsRetentionMinutes = ref<number>(DEFAULT_APRS_RETENTION_MINUTES)
  function setAprsRetentionMinutes(minutes: number): void {
    aprsRetentionMinutes.value = minutes
  }

  // The APRS channel the decode bridge keeps its radio on (MHz). Backend-owned
  // (`land/aprsChannelHz`, tuned by the bridge itself); this mirror exists only
  // so the Settings control can read/edit it.
  const aprsChannelMhz = ref<number>(DEFAULT_APRS_CHANNEL_MHZ)
  function setAprsChannelMhz(megahertz: number): void {
    aprsChannelMhz.value = megahertz
  }

  // The APRS-IS settings (server, optional callsign, range around this
  // machine). Backend-owned (`land.aprsIs*`, read by the APRS-IS feed); these
  // mirrors exist only so the Settings controls can read/edit them.
  // Off grid, a KISS TNC on the network (`host:port`), as well as or instead of the SDR.
  const aprsKissServer = ref<string>('')
  function setAprsKissServer(server: string): void {
    aprsKissServer.value = server
  }
  const aprsIsServer = ref<string>('')
  function setAprsIsServer(server: string): void {
    aprsIsServer.value = server
  }
  const aprsCallsign = ref<string>('')
  function setAprsCallsign(callsign: string): void {
    aprsCallsign.value = callsign
  }
  const aprsRangeKm = ref<number>(DEFAULT_APRS_RANGE_KM)
  function setAprsRangeKm(kilometres: number): void {
    aprsRangeKm.value = kilometres
  }

  // Seconds between the map's APRS updates while online (Settings › LAND ›
  // Refresh Interval, `land.refreshIntervalSec`). Off grid the map
  // keeps a fixed interval; either way the backend's source runs on its own.
  const refreshIntervalSec = ref<number>(DEFAULT_REFRESH_INTERVAL_S)
  function setRefreshIntervalSec(seconds: number): void {
    refreshIntervalSec.value = seconds
  }
  /** The interval the map polls at now (ms): the setting online, the fixed one off grid. */
  const aprsPollIntervalMs = computed(
    () =>
      (readAprsSource().isOffgrid ? OFFGRID_REFRESH_INTERVAL_S : refreshIntervalSec.value) * 1000,
  )

  // Where the APRS traffic comes from and how that source is doing, from the
  // last snapshot (null until one arrives, or from a backend without it).
  const aprsFeed = ref<AprsFeedInfo | null>(null)
  // The off-grid KISS TNC connection's state, from the same snapshot.
  const aprsKiss = ref<AprsKissInfo | null>(null)

  // Which data fields appear on APRS map labels. Persisted locally for instant
  // restore and mirrored to the backend by the Settings control, so the choice
  // follows the user across devices (see main.ts for the startup hydrate).
  const aprsLabelFields = usePersistedObject<AprsLabelFieldMap>(
    LS_APRS_LABEL_FIELDS_KEY,
    DEFAULT_APRS_LABEL_FIELDS,
  )
  function setAprsLabelFields(fields: AprsLabelFieldMap): void {
    aprsLabelFields.value = fields
  }

  // Whether each layer is currently shown. Held here rather than inside the map
  // controls so the side panel can show exactly what the map shows: hiding a
  // layer empties its list too, instead of leaving it listing things that are
  // no longer plotted. Only one is ever true (see `selectLayer`); the flags
  // stay separate because each map control owns one of them. They start off
  // and `hydrateDefaultLayers` lights whichever the persisted config names.
  /**
   * The APRS type the FILTER rail shows (ALL by default), persisted like
   * Sea's vessel family. The map and the FILTER list both read
   * `aprsShownStations`, so the two always agree.
   */
  const aprsCategoryRaw = usePersistedRef<string>('sentinel_land_aprsCategory', 'all')
  const aprsCategory = ref<AprsCategory>(
    isAprsCategory(aprsCategoryRaw.value) ? aprsCategoryRaw.value : 'all',
  )
  function setAprsCategory(category: AprsCategory): void {
    aprsCategory.value = category
    aprsCategoryRaw.value = category
  }
  /** The heard entries under the chosen rail type. */
  const aprsShownStations = computed(() =>
    aprsStations.value.filter((entry) => matchesAprsCategory(entry, aprsCategory.value)),
  )

  /**
   * Whether the APRS type buttons are open beneath ALL APRS on the FILTER
   * rail. Clicking ALL APRS while it is already showing folds them away, and
   * again opens them, like a group header; not persisted, so they open again
   * on the next visit.
   */
  const aprsTypesExpanded = ref(true)
  function setAprsTypesExpanded(expanded: boolean): void {
    aprsTypesExpanded.value = expanded
  }

  const aprsLayerVisible = ref(false)
  function setAprsLayerVisible(visible: boolean): void {
    aprsLayerVisible.value = visible
  }

  // The UK repeater directory itself lives in the `repeaters` store.
  const repeatersLayerVisible = ref(false)
  function setRepeatersLayerVisible(visible: boolean): void {
    repeatersLayerVisible.value = visible
  }

  /** The layer currently drawn, or null when none is (e.g. APRS with no receiver). */
  const activeLayer = computed<LandLayer | null>(() => {
    if (aprsLayerVisible.value) return 'aprs'
    if (repeatersLayerVisible.value) return 'repeaters'
    return null
  })

  /** Show exactly this layer (the others go off) — the sidebar tabs and the
   *  Settings picker both come through here. */
  function selectLayer(layer: LandLayer): void {
    aprsLayerVisible.value = layer === 'aprs'
    repeatersLayerVisible.value = layer === 'repeaters'
  }

  // SEARCH pane (LandFilter). Held on the store rather than in the teleported
  // pane, whose mount timing is fragile — this way the pane resumes exactly as
  // left when returning to Land, and a map click can expand a row before the
  // pane has even rendered.
  const searchQuery = usePersistedRef<string>('sentinel_land_filterQuery', '')
  const searchExpandedCallsign = usePersistedRef<string>('sentinel_land_filterExpanded', '')
  function setSearchQuery(query: string): void {
    searchQuery.value = query
  }
  function setSearchExpandedCallsign(callsign: string): void {
    searchExpandedCallsign.value = callsign
  }

  // Which map layer is shown by default (from the `land.defaultLayers` config —
  // a list for compatibility with the other domains, but at most one entry).
  const defaultLayers = ref<string[]>(['repeaters'])
  async function hydrateDefaultLayers(): Promise<void> {
    try {
      const res = await fetch('/api/settings/land')
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data?.defaultLayers)) {
        defaultLayers.value = narrowToOneLayer(data.defaultLayers as unknown[])
      }
      const interval = refreshIntervalInForce(data?.refreshIntervalSec)
      if (interval !== null) refreshIntervalSec.value = interval
    } catch {
      /* offline / transient — keep the default */
    }
  }

  /**
   * A saved list may name several layers (older configs did); keep only the
   * first known one, in `LAND_LAYERS` priority order, so the map never draws
   * more than one layer whatever the file says.
   */
  function narrowToOneLayer(layers: unknown[]): string[] {
    const chosen = LAND_LAYERS.find((layer) => layers.includes(layer))
    if (chosen) return [chosen]
    // A saved layer that no longer exists (traffic cameras, since removed)
    // falls back to the default rather than leaving the map blank.
    return layers.length > 0 ? ['repeaters'] : []
  }

  /**
   * The `land.defaultLayers` list the current flags describe, mirroring
   * `useSeaStore.currentDefaultLayers()`.
   */
  function currentDefaultLayers(): string[] {
    return activeLayer.value ? [activeLayer.value] : []
  }

  /**
   * Save the current flags as `land.defaultLayers` straight away — the
   * sidebar's layer tabs call this, so a toggle made on the map is what every
   * device (and the app-config JSON) sees, without an APPLY step.
   */
  function persistDefaultLayers(): Promise<void> {
    return settingsApi.put('land', 'defaultLayers', currentDefaultLayers())
  }

  let pollTimer: ReturnType<typeof setInterval> | null = null
  let pollers = 0

  /** Fetch the current APRS snapshot, replacing the held stations, objects and
   *  messages. Silent on transient/offline failures — the last-known lists
   *  simply persist. A backend older than objects and messages sends only
   *  `stations`; the missing lists read as empty. */
  async function fetchAprsStations(): Promise<void> {
    try {
      const res = await fetch('/api/land/aprs/stations')
      if (!res.ok) return
      const data = await res.json()
      if (!Array.isArray(data?.stations)) return
      const objects = Array.isArray(data.objects) ? (data.objects as AprsObjectReport[]) : []
      aprsStations.value = plottedEntries(data.stations as AprsStationReport[], objects)
      aprsMessages.value = Array.isArray(data.messages) ? (data.messages as AprsMessage[]) : []
      aprsFeed.value = isAprsFeedInfo(data.feed) ? data.feed : null
      aprsKiss.value = isAprsKissInfo(data.kiss) ? data.kiss : null
    } catch {
      /* offline / transient — keep the current list */
    }
  }

  /** Begin polling the station snapshot (ref-counted). The first caller fetches
   *  immediately and starts the interval; later callers just increment the count. */
  function startAprsPolling(): void {
    pollers += 1
    if (pollTimer !== null) return
    void fetchAprsStations()
    pollTimer = setInterval(() => void fetchAprsStations(), aprsPollIntervalMs.value)
  }

  /** Stop polling when the last consumer leaves (ref-counted). */
  function stopAprsPolling(): void {
    pollers = Math.max(0, pollers - 1)
    if (pollers > 0 || pollTimer === null) return
    clearInterval(pollTimer)
    pollTimer = null
  }

  // A changed interval (the setting, or a move between online and off grid)
  // takes effect at once rather than at the next mount: the running timer is
  // replaced, without an extra fetch.
  watch(aprsPollIntervalMs, (intervalMs) => {
    if (pollTimer === null) return
    clearInterval(pollTimer)
    pollTimer = setInterval(() => void fetchAprsStations(), intervalMs)
  })

  return {
    aprsStations,
    aprsMessages,
    aprsRetentionMinutes,
    setAprsRetentionMinutes,
    aprsChannelMhz,
    setAprsChannelMhz,
    aprsIsServer,
    setAprsIsServer,
    aprsKissServer,
    setAprsKissServer,
    aprsCallsign,
    setAprsCallsign,
    aprsRangeKm,
    setAprsRangeKm,
    aprsFeed,
    aprsKiss,
    aprsCategory,
    setAprsCategory,
    aprsShownStations,
    refreshIntervalSec,
    setRefreshIntervalSec,
    aprsLabelFields,
    setAprsLabelFields,
    aprsLayerVisible,
    aprsTypesExpanded,
    setAprsTypesExpanded,
    setAprsLayerVisible,
    repeatersLayerVisible,
    setRepeatersLayerVisible,
    activeLayer,
    selectLayer,
    searchQuery,
    setSearchQuery,
    searchExpandedCallsign,
    setSearchExpandedCallsign,
    defaultLayers,
    hydrateDefaultLayers,
    currentDefaultLayers,
    persistDefaultLayers,
    fetchAprsStations,
    startAprsPolling,
    stopAprsPolling,
  }
})
