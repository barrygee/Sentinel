import { isAprsCategory, matchesAprsCategory, type AprsCategory } from '../utils/aprsCategory'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { DEFAULT_MESH_LABEL_FIELDS, type MeshLabelFields } from '@sentinel/meshcore/map/meshLabel'
import { usePersistedObject, usePersistedRef } from '@sentinel/shell-api/stores/_persist'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import type { RoutePoint } from '../utils/aprsRoutes'

/** How the KISS TNC connection is doing (the snapshot's `kiss`). */
export interface AprsKissInfo {
  status: 'disabled' | 'invalid-config' | 'connecting' | 'live' | 'reconnecting'
  /** Why the TNC can't be used, or why the last connection ended. */
  error: string | null
  /** `host:port` connected to, while one is set. */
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

/** One relay on a packet's route to the receiver. */
export interface AprsRouteHop {
  /** Null when the digipeater relayed the packet without adding its callsign. */
  callsign: string | null
  /** A gateway that put another network's packet on air, rather than a digipeater. */
  gateway: boolean
  /** Last known position, kept for a day; both null when unknown. */
  latitude: number | null
  longitude: number | null
}

/** One way a station's packets reached the receiver. No hops means heard direct. */
export interface AprsRoute {
  /** The packet's path as received, e.g. "MB7UXX*,WIDE2-1". */
  path: string
  hops: AprsRouteHop[]
  last_heard_ms: number
}

/**
 * One plotted APRS entry: a station's latest fix (GET /api/comms/aprs/stations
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
  /** The routes its packets took lately, newest first; an object's are its owner's. */
  routes: AprsRoute[]
}

/** An object or item as GET /api/comms/aprs/stations returns it (`objects`). */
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
  /** Absent from a backend older than routes. */
  routes?: AprsRoute[]
}

/** What an APRS message row is. Bulletins and announcements go to everyone. */
export type AprsMessageKind = 'message' | 'bulletin' | 'group-bulletin' | 'announcement'

/** A heard message, bulletin or announcement (GET /api/comms/aprs/stations `messages`). */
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

/** A station from the API, which leaves out the fields only objects use (and,
 *  from a backend older than them, the routes). */
type AprsStationReport = Omit<AprsStation, 'kind' | 'owner' | 'routes'> & { routes?: AprsRoute[] }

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
    routes: station.routes ?? [],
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
      routes: object.routes ?? [],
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
 * The Comms map's data layers. Exactly one is drawn at a time — chosen from the
 * sidebar's tabs beneath FILTER, or Settings › COMMS › Map Layers — because each
 * layer is hundreds to thousands of DOM markers and stacking them buries the
 * map. Order is the fallback priority when a saved config lists several. MESH is
 * the MeshCore live map (`@sentinel/meshcore`, ADR 0012).
 */
export const COMMS_LAYERS = ['mesh', 'aprs', 'repeaters'] as const
export type CommsLayer = (typeof COMMS_LAYERS)[number]

export function isCommsLayer(value: unknown): value is CommsLayer {
  return (COMMS_LAYERS as readonly unknown[]).includes(value)
}

/** The MESH layer's panes: its live log, and the scopes for its channels. */
export type MeshPane = 'traffic' | 'scopes'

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
 * Comms domain store — holds the APRS stations plotted on the Comms map.
 *
 * Stations are populated server-side, from the APRS decode ingest path and the
 * KISS TNC feed, and exposed as a snapshot the map polls (mirroring the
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
/** Fallback mesh history shown in Settings until the DB value hydrates (minutes). */
const DEFAULT_MESH_RETENTION_MINUTES = 24 * 60
/** Which mesh traffic is shown: only what is heard while the page is open, or what was kept as well. */
export type MeshTraffic = 'live' | 'retained'
export const isMeshTraffic = (value: unknown): value is MeshTraffic =>
  value === 'live' || value === 'retained'
/** How often the map fetches the APRS snapshot while it is open (ms). */
const APRS_POLL_INTERVAL_MS = 5_000

export const useCommsStore = defineStore('comms', () => {
  // Every plotted entry — stations and objects alike (see `plottedEntries`).
  const aprsStations = ref<AprsStation[]>([])
  // Messages and bulletins heard, newest first. Not plotted: they carry no position.
  const aprsMessages = ref<AprsMessage[]>([])

  // Where APRS is received, for drawing routes and measuring range. CommsView
  // keeps it current (`useAprsReceiverPosition`); null while unknown.
  const aprsReceiverPosition = ref<RoutePoint | null>(null)
  function setAprsReceiverPosition(position: RoutePoint | null): void {
    aprsReceiverPosition.value = position
  }

  // How long a heard station is retained on the map (minutes). Backend-enforced;
  // this mirror exists only so the Settings control can read/edit it.
  const aprsRetentionMinutes = ref<number>(DEFAULT_APRS_RETENTION_MINUTES)
  function setAprsRetentionMinutes(minutes: number): void {
    aprsRetentionMinutes.value = minutes
  }

  // The APRS channel the decode bridge keeps its radio on (MHz). Backend-owned
  // (`comms/aprsChannelHz`, tuned by the bridge itself); this mirror exists only
  // so the Settings control can read/edit it.
  const aprsChannelMhz = ref<number>(DEFAULT_APRS_CHANNEL_MHZ)
  function setAprsChannelMhz(megahertz: number): void {
    aprsChannelMhz.value = megahertz
  }

  // A KISS TNC on the network (`host:port`), as well as or instead of the SDR.
  // Backend-owned (`comms.aprsKissServer`); this mirror exists only so the
  // Settings control can read/edit it.
  const aprsKissServer = ref<string>('')
  function setAprsKissServer(server: string): void {
    aprsKissServer.value = server
  }
  // The KISS TNC connection's state, from the last snapshot (null until one arrives).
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
  const aprsCategoryRaw = usePersistedRef<string>('sentinel_comms_aprsCategory', 'all')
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
   * Whether the APRS type buttons are open beneath APRS on the FILTER
   * rail. Clicking APRS while it is already showing folds them away, and
   * again opens them, like a group header; not persisted, so they open again
   * on the next visit.
   */
  const aprsTypesExpanded = ref(true)
  function setAprsTypesExpanded(expanded: boolean): void {
    aprsTypesExpanded.value = expanded
  }

  /** What the MESH pane shows. Not persisted: a visit starts on the traffic. */
  const meshPane = ref<MeshPane>('traffic')
  function setMeshPane(pane: MeshPane): void {
    meshPane.value = pane
  }

  const aprsLayerVisible = ref(false)
  function setAprsLayerVisible(visible: boolean): void {
    aprsLayerVisible.value = visible
  }

  // How long mesh traffic is kept (minutes). Backend-enforced; this mirror exists
  // only so the Settings control can read/edit it.
  const meshRetentionMinutes = ref<number>(DEFAULT_MESH_RETENTION_MINUTES)
  function setMeshRetentionMinutes(minutes: number): void {
    meshRetentionMinutes.value = minutes
  }

  // Kept in the browser too, so the map opens on the right traffic before the settings are read.
  const meshTraffic = usePersistedRef<MeshTraffic>('sentinel_comms_meshTraffic', 'retained')
  function setMeshTraffic(traffic: MeshTraffic): void {
    meshTraffic.value = traffic
  }

  /** What the mesh nodes' map labels show. */
  const meshLabelFields = usePersistedObject<MeshLabelFields>(
    'sentinel_comms_meshLabelFields',
    DEFAULT_MESH_LABEL_FIELDS,
  )
  function setMeshLabelFields(fields: MeshLabelFields): void {
    meshLabelFields.value = fields
  }

  /** Adopt the saved label fields: only known ones, and only true or false, as the file can be edited by hand. */
  function adoptMeshLabelFields(saved: unknown): void {
    if (typeof saved !== 'object' || saved === null) return
    const fields = { ...meshLabelFields.value }
    for (const field of Object.keys(DEFAULT_MESH_LABEL_FIELDS) as (keyof MeshLabelFields)[]) {
      const isShown = (saved as Record<string, unknown>)[field]
      if (typeof isShown === 'boolean') fields[field] = isShown
    }
    setMeshLabelFields(fields)
  }

  // The MeshCore live map; its data and status live in `@sentinel/meshcore`.
  const meshLayerVisible = ref(false)
  function setMeshLayerVisible(visible: boolean): void {
    meshLayerVisible.value = visible
  }

  // The UK repeater directory itself lives in the `repeaters` store.
  const repeatersLayerVisible = ref(false)
  function setRepeatersLayerVisible(visible: boolean): void {
    repeatersLayerVisible.value = visible
  }

  /** The layer currently drawn, or null when none is (e.g. APRS with no receiver). */
  const activeLayer = computed<CommsLayer | null>(() => {
    if (meshLayerVisible.value) return 'mesh'
    if (aprsLayerVisible.value) return 'aprs'
    if (repeatersLayerVisible.value) return 'repeaters'
    return null
  })

  /** Show exactly this layer (the others go off) — the sidebar tabs and the
   *  Settings picker both come through here. */
  function selectLayer(layer: CommsLayer): void {
    meshLayerVisible.value = layer === 'mesh'
    aprsLayerVisible.value = layer === 'aprs'
    repeatersLayerVisible.value = layer === 'repeaters'
  }

  // SEARCH pane (CommsFilter). Held on the store rather than in the teleported
  // pane, whose mount timing is fragile — this way the pane resumes exactly as
  // left when returning to Comms, and a map click can expand a row before the
  // pane has even rendered.
  const searchQuery = usePersistedRef<string>('sentinel_comms_filterQuery', '')
  const searchExpandedCallsign = usePersistedRef<string>('sentinel_comms_filterExpanded', '')
  function setSearchQuery(query: string): void {
    searchQuery.value = query
  }
  function setSearchExpandedCallsign(callsign: string): void {
    searchExpandedCallsign.value = callsign
  }

  // Where the operator left the map, so coming back to Comms resumes there.
  const mapCenter = ref<[number, number] | null>(null)
  const mapZoom = ref<number | null>(null)
  function saveMapState(center: [number, number], zoom: number): void {
    mapCenter.value = center
    mapZoom.value = zoom
  }

  // Which map layer is shown by default (from the `comms.defaultLayers` config —
  // a list for compatibility with the other domains, but at most one entry).
  const defaultLayers = ref<string[]>(['repeaters'])
  async function hydrateDefaultLayers(): Promise<void> {
    try {
      const res = await fetch('/api/settings/comms')
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data?.defaultLayers)) {
        defaultLayers.value = narrowToOneLayer(data.defaultLayers as unknown[])
      }
      if (isMeshTraffic(data?.meshTraffic)) setMeshTraffic(data.meshTraffic)
      adoptMeshLabelFields(data?.meshLabelFields)
    } catch {
      /* offline / transient — keep the default */
    }
  }

  /**
   * A saved list may name several layers (older configs did); keep only the
   * first known one, in `COMMS_LAYERS` priority order, so the map never draws
   * more than one layer whatever the file says.
   */
  function narrowToOneLayer(layers: unknown[]): string[] {
    const chosen = COMMS_LAYERS.find((layer) => layers.includes(layer))
    if (chosen) return [chosen]
    // A saved layer that no longer exists (traffic cameras, since removed)
    // falls back to the default rather than leaving the map blank.
    return layers.length > 0 ? ['repeaters'] : []
  }

  /**
   * The `comms.defaultLayers` list the current flags describe, mirroring
   * `useSeaStore.currentDefaultLayers()`.
   */
  function currentDefaultLayers(): string[] {
    return activeLayer.value ? [activeLayer.value] : []
  }

  /**
   * Save the current flags as `comms.defaultLayers` straight away — the
   * sidebar's layer tabs call this, so a toggle made on the map is what every
   * device (and the app-config JSON) sees, without an APPLY step.
   */
  function persistDefaultLayers(): Promise<void> {
    return settingsApi.put('comms', 'defaultLayers', currentDefaultLayers())
  }

  let pollTimer: ReturnType<typeof setInterval> | null = null
  let pollers = 0

  /** Fetch the current APRS snapshot, replacing the held stations, objects and
   *  messages. Silent on transient/offline failures — the last-known lists
   *  simply persist. A backend older than objects and messages sends only
   *  `stations`; the missing lists read as empty. */
  async function fetchAprsStations(): Promise<void> {
    try {
      const res = await fetch('/api/comms/aprs/stations')
      if (!res.ok) return
      const data = await res.json()
      if (!Array.isArray(data?.stations)) return
      const objects = Array.isArray(data.objects) ? (data.objects as AprsObjectReport[]) : []
      aprsStations.value = plottedEntries(data.stations as AprsStationReport[], objects)
      aprsMessages.value = Array.isArray(data.messages) ? (data.messages as AprsMessage[]) : []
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
    pollTimer = setInterval(() => void fetchAprsStations(), APRS_POLL_INTERVAL_MS)
  }

  /** Stop polling when the last consumer leaves (ref-counted). */
  function stopAprsPolling(): void {
    pollers = Math.max(0, pollers - 1)
    if (pollers > 0 || pollTimer === null) return
    clearInterval(pollTimer)
    pollTimer = null
  }

  return {
    aprsStations,
    aprsMessages,
    aprsReceiverPosition,
    setAprsReceiverPosition,
    meshRetentionMinutes,
    setMeshRetentionMinutes,
    meshTraffic,
    meshLabelFields,
    setMeshLabelFields,
    setMeshTraffic,
    aprsRetentionMinutes,
    setAprsRetentionMinutes,
    aprsChannelMhz,
    setAprsChannelMhz,
    aprsKissServer,
    setAprsKissServer,
    aprsKiss,
    aprsCategory,
    setAprsCategory,
    aprsShownStations,
    aprsLabelFields,
    setAprsLabelFields,
    aprsLayerVisible,
    aprsTypesExpanded,
    setAprsTypesExpanded,
    setAprsLayerVisible,
    repeatersLayerVisible,
    setRepeatersLayerVisible,
    meshPane,
    setMeshPane,
    meshLayerVisible,
    setMeshLayerVisible,
    activeLayer,
    selectLayer,
    searchQuery,
    setSearchQuery,
    searchExpandedCallsign,
    setSearchExpandedCallsign,
    mapCenter,
    mapZoom,
    saveMapState,
    defaultLayers,
    hydrateDefaultLayers,
    currentDefaultLayers,
    persistDefaultLayers,
    fetchAprsStations,
    startAprsPolling,
    stopAprsPolling,
  }
})
