import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import {
  useAirStore,
  AIRCRAFT_ICON_STYLE_SETTING,
  isAircraftIconStyle,
  DEFAULT_OVERHEAD_ALERT_RADIUS_NM,
  USER_ALERT_LOCATION_ID,
  parseStoredOverheadAlerts,
  sdrManagerAlertLocationId,
  DEFAULT_SQUAWK_WATCH_INTERVAL_SEC,
  SQUAWK_WATCH_INTERVAL_SETTING,
  DEFAULT_ONLINE_REFRESH_INTERVAL_SEC,
  DEFAULT_ONLINE_DAILY_CALL_LIMIT,
  ONLINE_DAILY_CALL_LIMIT_SETTING,
  ONLINE_REFRESH_INTERVAL_SETTING,
} from './air'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useThemeStore } from '@sentinel/shell-api/stores/theme'

const LS_OVERLAYS = 'overlayStates'
const LS_TAGS = 'adsbTagFields_v3'
const LS_RADIUS = 'overheadAlertRadiusNm'

describe('air store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('altitudeColouringShown', () => {
    it('follows the switch on the dark and light maps', () => {
      const store = useAirStore()
      expect(store.altitudeColouringShown).toBe(true)
      useThemeStore().setMapTheme('light')
      expect(store.altitudeColouringShown).toBe(true)
      store.setOverlay('altitudeColouring', false)
      expect(store.altitudeColouringShown).toBe(false)
    })

    it('is off on the NIGHT map without changing the switch', () => {
      const store = useAirStore()
      useThemeStore().setMapTheme('night')
      expect(store.altitudeColouringShown).toBe(false)
      expect(store.overlayStates.altitudeColouring).toBe(true)
      useThemeStore().setMapTheme('dark')
      expect(store.altitudeColouringShown).toBe(true)
    })
  })

  describe('online refresh interval', () => {
    it('starts at the backend default of 60 seconds', () => {
      expect(DEFAULT_ONLINE_REFRESH_INTERVAL_SEC).toBe(60)
      expect(useAirStore().onlineRefreshIntervalSec).toBe(60)
    })

    it('sets the interval', () => {
      const store = useAirStore()
      store.setOnlineRefreshIntervalSec(240)
      expect(store.onlineRefreshIntervalSec).toBe(240)
    })

    it('names the setting key the backend reads', () => {
      expect(ONLINE_REFRESH_INTERVAL_SETTING).toBe('onlineRefreshIntervalSec')
    })
  })

  describe('online daily call limit', () => {
    it("starts at 0, the feed's own figure", () => {
      expect(DEFAULT_ONLINE_DAILY_CALL_LIMIT).toBe(0)
      expect(useAirStore().onlineDailyCallLimit).toBe(0)
    })

    it('holds a limit set for it', () => {
      const store = useAirStore()
      store.setOnlineDailyCallLimit(750)
      expect(store.onlineDailyCallLimit).toBe(750)
    })

    it('names the setting key the backend reads', () => {
      expect(ONLINE_DAILY_CALL_LIMIT_SETTING).toBe('onlineDailyCallLimit')
    })
  })

  describe('squawk watch interval', () => {
    it('starts each mode at its backend default: 300 s online, 20 s off grid', () => {
      expect(DEFAULT_SQUAWK_WATCH_INTERVAL_SEC).toEqual({ online: 300, offgrid: 20 })
      expect(useAirStore().squawkWatchIntervalSec).toEqual({ online: 300, offgrid: 20 })
    })

    it('sets one mode without touching the other', () => {
      const store = useAirStore()
      store.setSquawkWatchIntervalSec('online', 45)
      expect(store.squawkWatchIntervalSec).toEqual({ online: 45, offgrid: 20 })
      store.setSquawkWatchIntervalSec('offgrid', 5)
      expect(store.squawkWatchIntervalSec).toEqual({ online: 45, offgrid: 5 })
    })

    it('names the setting keys the backend reads', () => {
      expect(SQUAWK_WATCH_INTERVAL_SETTING).toEqual({
        online: 'squawkWatchOnlineIntervalSec',
        offgrid: 'squawkWatchOffgridIntervalSec',
      })
    })
  })

  it('initialises overlay states to the defaults', () => {
    const store = useAirStore()
    expect(store.overlayStates.adsb).toBe(true)
    expect(store.filterQuery).toBe('')
    expect(store.filterOpen).toBe(false)
    expect(store.mapCenter).toBeNull()
    expect(store.mapZoom).toBeNull()
    expect(store.pitch).toBe(0)
  })

  it('shows the altitude key by default, so existing installs keep the bar', () => {
    expect(useAirStore().overlayStates.altitudeKey).toBe(true)
  })

  it('shows the altitude key when the stored overlays predate the flag', () => {
    // A browser that saved its overlays before the key had its own switch has
    // no `altitudeKey`; the default must fill it in rather than leave it unset.
    localStorage.setItem(LS_OVERLAYS, JSON.stringify({ altitudeColouring: true, airports: false }))
    const store = useAirStore()
    expect(store.overlayStates.altitudeKey).toBe(true)
    expect(store.overlayStates.airports).toBe(false)
  })

  describe('overlay migration', () => {
    it('drops the legacy overhead flags — they are alert settings now', () => {
      localStorage.setItem(
        LS_OVERLAYS,
        JSON.stringify({ overheadAlerts: true, overheadAlertsCivil: true, adsb: false }),
      )
      const overlays = useAirStore().overlayStates as unknown as Record<string, unknown>
      // They live on `overheadAlerts`, per location — see the migration below.
      expect(overlays.overheadAlerts).toBeUndefined()
      expect(overlays.overheadAlertsCivil).toBeUndefined()
      expect(overlays.overheadAlertsMil).toBeUndefined()
    })

    it('keeps a stored value with no legacy flag', () => {
      localStorage.setItem(LS_OVERLAYS, JSON.stringify({ adsb: false }))
      const store = useAirStore()
      expect(store.overlayStates.adsb).toBe(false)
    })
  })

  describe('overhead alerts, per location', () => {
    it('defaults a location to off at the default radius', () => {
      const store = useAirStore()
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID)).toEqual({
        civil: false,
        mil: false,
        radiusNm: DEFAULT_OVERHEAD_ALERT_RADIUS_NM,
      })
    })

    it('names an SDR Manager location by its host id', () => {
      expect(sdrManagerAlertLocationId(7)).toBe('sdr-manager:7')
    })

    it('patches one field, leaving the rest of that location alone', () => {
      const store = useAirStore()
      store.setOverheadAlert(USER_ALERT_LOCATION_ID, { radiusNm: 25 })
      store.setOverheadAlert(USER_ALERT_LOCATION_ID, { mil: true })
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID)).toEqual({
        civil: false,
        mil: true,
        radiusNm: 25,
      })
    })

    it('keeps each location’s settings independent', () => {
      const store = useAirStore()
      const hostLocationId = sdrManagerAlertLocationId(1)
      store.setOverheadAlert(USER_ALERT_LOCATION_ID, { civil: true, radiusNm: 5 })
      store.setOverheadAlert(hostLocationId, { mil: true, radiusNm: 40 })
      // Each SDR host watches its own patch of sky at its own radius.
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID)).toMatchObject({
        civil: true,
        radiusNm: 5,
      })
      expect(store.overheadAlertFor(hostLocationId)).toMatchObject({ mil: true, radiusNm: 40 })
    })

    it.each([0, -5, Number.NaN])('refuses a radius of %s', (radiusNm) => {
      const store = useAirStore()
      store.setOverheadAlert(USER_ALERT_LOCATION_ID, { radiusNm })
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(
        DEFAULT_OVERHEAD_ALERT_RADIUS_NM,
      )
    })

    it('persists the settings', () => {
      useAirStore().setOverheadAlert(sdrManagerAlertLocationId(2), { civil: true, radiusNm: 15 })
      // The operator's own location is always present (the migration seeds it),
      // so this asserts the SDR host's entry rather than the whole map.
      expect(JSON.parse(localStorage.getItem('overheadAlerts') ?? '{}')['sdr-manager:2']).toEqual({
        civil: true,
        mil: false,
        radiusNm: 15,
      })
    })

    it('restores persisted settings', () => {
      localStorage.setItem(
        'overheadAlerts',
        JSON.stringify({ 'sdr-manager:3': { civil: true, mil: false, radiusNm: 30 } }),
      )
      expect(useAirStore().overheadAlertFor('sdr-manager:3')).toEqual({
        civil: true,
        mil: false,
        radiusNm: 30,
      })
    })

    it('forgets a location that has left the fleet', () => {
      const store = useAirStore()
      const hostLocationId = sdrManagerAlertLocationId(4)
      store.setOverheadAlert(hostLocationId, { civil: true })
      store.forgetOverheadAlert(hostLocationId)
      expect(store.overheadAlertFor(hostLocationId).civil).toBe(false)
      expect(
        JSON.parse(localStorage.getItem('overheadAlerts') ?? '{}')[hostLocationId],
      ).toBeUndefined()
    })

    it('forgetting an unknown location changes nothing', () => {
      const store = useAirStore()
      store.setOverheadAlert(USER_ALERT_LOCATION_ID, { civil: true })
      store.forgetOverheadAlert('sdr-manager:999')
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(true)
    })

    describe('migrating the pre-split single configuration', () => {
      it('carries the old civil/mil flags and radius onto your own location', () => {
        localStorage.setItem(
          LS_OVERLAYS,
          JSON.stringify({ overheadAlertsCivil: true, overheadAlertsMil: false }),
        )
        localStorage.setItem('overheadAlertRadiusNm', '18')
        // An existing setup must keep alerting on exactly what it did before.
        expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID)).toEqual({
          civil: true,
          mil: false,
          radiusNm: 18,
        })
      })

      it('reads the even older single overheadAlerts flag as both classes', () => {
        localStorage.setItem(LS_OVERLAYS, JSON.stringify({ overheadAlerts: true }))
        expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID)).toMatchObject({
          civil: true,
          mil: true,
        })
      })

      it('prefers already-migrated settings over the legacy flags', () => {
        localStorage.setItem(LS_OVERLAYS, JSON.stringify({ overheadAlertsCivil: true }))
        localStorage.setItem(
          'overheadAlerts',
          JSON.stringify({ user: { civil: false, mil: false, radiusNm: 10 } }),
        )
        expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(false)
      })

      it('survives unreadable stored settings', () => {
        localStorage.setItem('overheadAlerts', '{oops')
        expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(false)
      })
    })
  })

  describe('tag-field migration', () => {
    it('merges a stored tag map over the defaults', () => {
      localStorage.setItem(LS_TAGS, JSON.stringify({ civil: { altitude: true } }))
      const store = useAirStore()
      expect(store.adsbTagFields.civil.altitude).toBe(true)
      expect(store.adsbTagFields.civil.callsign).toBe(true) // from defaults
    })

    it('falls back to defaults when a side is not an object map', () => {
      localStorage.setItem(LS_TAGS, JSON.stringify({ civil: 'nope', mil: ['arr'] }))
      const store = useAirStore()
      expect(store.adsbTagFields.civil.callsign).toBe(true)
      expect(store.adsbTagFields.mil.aircraftType).toBe(true) // mil default
    })

    it('merges a stored always on map over the defaults', () => {
      localStorage.setItem(LS_TAGS, JSON.stringify({ always: { callsign: true } }))
      const store = useAirStore()
      expect(store.adsbTagFields.always.callsign).toBe(true)
      expect(store.adsbTagFields.always.altitude).toBe(false)
    })

    it('merges a stored mil tag map over the defaults', () => {
      localStorage.setItem(LS_TAGS, JSON.stringify({ mil: { squawk: true } }))
      const store = useAirStore()
      expect(store.adsbTagFields.mil.squawk).toBe(true)
      expect(store.adsbTagFields.mil.callsign).toBe(true) // from defaults
    })
  })

  describe('reading the legacy radius during migration', () => {
    // The pre-split radius has no setting of its own any more; it survives only
    // to be carried onto the operator's own alert location.
    function migratedRadius(): number {
      localStorage.setItem(LS_OVERLAYS, JSON.stringify({ overheadAlertsCivil: true }))
      return useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm
    }

    it('reads a valid positive number', () => {
      localStorage.setItem(LS_RADIUS, '25')
      expect(migratedRadius()).toBe(25)
    })

    it.each([
      ['a non-positive value', '-5'],
      ['a non-numeric value', 'abc'],
    ])('falls back to the default for %s', (_case, stored) => {
      localStorage.setItem(LS_RADIUS, stored)
      expect(migratedRadius()).toBe(DEFAULT_OVERHEAD_ALERT_RADIUS_NM)
    })

    it('defaults when localStorage throws', () => {
      vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(
        DEFAULT_OVERHEAD_ALERT_RADIUS_NM,
      )
    })

    it('defaults when only the radius key is unreadable', () => {
      localStorage.setItem(LS_OVERLAYS, JSON.stringify({ overheadAlertsCivil: true }))
      const real = localStorage.getItem.bind(localStorage)
      vi.spyOn(localStorage, 'getItem').mockImplementation((key: string) => {
        if (key === LS_RADIUS) throw new Error('blocked')
        return real(key)
      })
      // The migration still runs; only the radius falls back.
      expect(useAirStore().overheadAlertFor(USER_ALERT_LOCATION_ID)).toMatchObject({
        civil: true,
        radiusNm: DEFAULT_OVERHEAD_ALERT_RADIUS_NM,
      })
    })
  })

  it('setOverlay updates and persists a single overlay', () => {
    const store = useAirStore()
    store.setOverlay('airports', false)
    expect(store.overlayStates.airports).toBe(false)
    expect(JSON.parse(localStorage.getItem(LS_OVERLAYS)!).airports).toBe(false)
  })

  it('setAdsbTagFields replaces the field config', () => {
    const store = useAirStore()
    store.setAdsbTagFields({
      ...store.adsbTagFields,
      civil: { ...store.adsbTagFields.civil, squawk: true },
    })
    expect(store.adsbTagFields.civil.squawk).toBe(true)
  })

  describe('persisting alert settings', () => {
    it('swallows write failures, keeping the in-memory settings', () => {
      const store = useAirStore()
      vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw new Error('quota')
      })
      expect(() => store.setOverheadAlert(USER_ALERT_LOCATION_ID, { radiusNm: 30 })).not.toThrow()
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID).radiusNm).toBe(30)
    })
  })

  it('setFilter, toggleFilter and saveMapState update map/filter state', () => {
    const store = useAirStore()
    store.setFilter('BAW')
    expect(store.filterQuery).toBe('BAW')
    store.toggleFilter()
    expect(store.filterOpen).toBe(true)
    store.saveMapState([1, 2], 5, 45)
    expect(store.mapCenter).toEqual([1, 2])
    expect(store.mapZoom).toBe(5)
    expect(store.pitch).toBe(45)
  })

  describe('airFilterCategory', () => {
    it('defaults to aircraft', () => {
      expect(useAirStore().airFilterCategory).toBe('aircraft')
    })

    it('setAirFilterCategory updates and persists the active category', () => {
      const store = useAirStore()
      store.setAirFilterCategory('mil')
      expect(store.airFilterCategory).toBe('mil')
      expect(localStorage.getItem('sentinel_air_filterCategory')).toBe('"mil"')
    })

    it('restores a persisted valid category and ignores an invalid one', () => {
      localStorage.setItem('sentinel_air_filterCategory', '"airports"')
      expect(useAirStore().airFilterCategory).toBe('airports')
      setActivePinia(createPinia())
      localStorage.setItem('sentinel_air_filterCategory', '"bogus"')
      expect(useAirStore().airFilterCategory).toBe('aircraft')
    })
  })
})
describe('air store — ADS-B filter overlays', () => {
  it('shows ground vehicles and towers by default', () => {
    const store = useAirStore()
    // Both are part of the picture until the operator says otherwise; the map
    // reads them as "shown" and inverts them onto the control's "hide".
    expect(store.overlayStates.groundVehicles).toBe(true)
    expect(store.overlayStates.towers).toBe(true)
  })

  it('persists them like every other overlay', () => {
    const store = useAirStore()
    store.setOverlay('groundVehicles', false)
    store.setOverlay('towers', false)
    const stored = JSON.parse(localStorage.getItem('overlayStates') ?? '{}')
    expect(stored.groundVehicles).toBe(false)
    expect(stored.towers).toBe(false)
  })
})

describe('air store — map layers config mirroring', () => {
  let putSpy: ReturnType<typeof vi.spyOn>

  beforeEach(async () => {
    localStorage.clear()
    setActivePinia(createPinia())
    const settingsApi = await import('@sentinel/shell-api/services/settingsApi')
    putSpy = vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const ALL_DEFAULT_LAYERS = {
    rangeRings: false,
    aara: true,
    awacs: true,
    groundVehicles: true,
    towers: true,
    airports: true,
    militaryBases: true,
    altitudeColouring: true,
    altitudeKey: true,
  }

  it('writes air.mapLayers when a configurable overlay changes', () => {
    const store = useAirStore()
    store.setOverlay('rangeRings', true)
    expect(putSpy).toHaveBeenCalledWith('air', 'mapLayers', {
      ...ALL_DEFAULT_LAYERS,
      rangeRings: true,
    })
  })

  it.each(['adsb', 'adsbLabels'] as const)(
    'does not write air.mapLayers for the non-configurable %s overlay',
    (overlayKey) => {
      useAirStore().setOverlay(overlayKey, false)
      expect(putSpy).not.toHaveBeenCalled()
    },
  )

  it('persistMapLayers writes only the configurable overlays', async () => {
    const store = useAirStore()
    await store.persistMapLayers()
    const written = putSpy.mock.calls[0]![2] as Record<string, boolean>
    expect(written).toEqual(ALL_DEFAULT_LAYERS)
    expect(written).not.toHaveProperty('adsb')
    expect(written).not.toHaveProperty('adsbLabels')
  })

  describe('hydrateMapLayers', () => {
    it('adopts boolean values for configurable overlays', () => {
      const store = useAirStore()
      store.hydrateMapLayers({ rangeRings: true, airports: false })
      expect(store.overlayStates.rangeRings).toBe(true)
      expect(store.overlayStates.airports).toBe(false)
      expect(store.overlayStates.awacs).toBe(true)
    })

    it('ignores non-boolean values and keys that are not configurable overlays', () => {
      const store = useAirStore()
      store.hydrateMapLayers({ rangeRings: 'on', adsb: false, adsbLabels: false })
      expect(store.overlayStates.rangeRings).toBe(false)
      expect(store.overlayStates.adsb).toBe(true)
      expect(store.overlayStates.adsbLabels).toBe(true)
    })

    it.each([null, undefined, 'x', 7, [true]])('ignores a non-object value: %s', (value) => {
      const store = useAirStore()
      store.hydrateMapLayers(value)
      expect(store.overlayStates.rangeRings).toBe(false)
    })

    it('adopts the altitude key independently of altitude colouring', () => {
      const store = useAirStore()
      store.hydrateMapLayers({ altitudeColouring: true, altitudeKey: false })
      expect(store.overlayStates.altitudeColouring).toBe(true)
      expect(store.overlayStates.altitudeKey).toBe(false)
    })

    it('does not write back to the config database', () => {
      useAirStore().hydrateMapLayers({ rangeRings: true })
      expect(putSpy).not.toHaveBeenCalled()
    })
  })
  describe('ADS-B type filter (ALL / CIVIL / MILITARY)', () => {
    it('starts at ALL when nothing has been persisted', () => {
      expect(useAirStore().adsbTypeFilter).toBe('all')
    })

    it.each(['all', 'civil', 'mil'] as const)('restores the persisted %s filter', (mode) => {
      localStorage.setItem('adsbFilter', JSON.stringify({ typeFilter: mode, allHidden: false }))
      setActivePinia(createPinia())
      expect(useAirStore().adsbTypeFilter).toBe(mode)
    })

    it('falls back to ALL when the persisted filter names an unknown mode', () => {
      localStorage.setItem('adsbFilter', JSON.stringify({ typeFilter: 'gliders' }))
      setActivePinia(createPinia())
      expect(useAirStore().adsbTypeFilter).toBe('all')
    })

    it('falls back to ALL when the persisted entry is not valid JSON', () => {
      localStorage.setItem('adsbFilter', 'not json at all')
      setActivePinia(createPinia())
      expect(useAirStore().adsbTypeFilter).toBe('all')
    })

    it('falls back to ALL when localStorage cannot be read', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('storage disabled')
      })
      setActivePinia(createPinia())
      expect(useAirStore().adsbTypeFilter).toBe('all')
    })

    it('records the chosen mode and persists it under the key the map control reads', () => {
      const store = useAirStore()
      store.setAdsbTypeFilter('mil')
      expect(store.adsbTypeFilter).toBe('mil')
      expect(JSON.parse(localStorage.getItem('adsbFilter')!)).toEqual({
        typeFilter: 'mil',
        allHidden: false,
      })
    })

    it('still records the mode when the write to localStorage fails', () => {
      const store = useAirStore()
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('quota exceeded')
      })
      store.setAdsbTypeFilter('civil')
      expect(store.adsbTypeFilter).toBe('civil')
    })
  })
})

describe('air store — overhead alerts from the config database', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('parseStoredOverheadAlerts', () => {
    it.each([[undefined], [null], ['on'], [[]]])('rejects %j', (stored) => {
      expect(parseStoredOverheadAlerts(stored)).toBeNull()
    })

    it('passes a per-location record through', () => {
      const stored = { user: { civil: true, mil: false, radiusNm: 4 } }
      expect(parseStoredOverheadAlerts(stored)).toEqual(stored)
    })

    it('maps the pre-split single configuration onto your own location', () => {
      expect(parseStoredOverheadAlerts({ civil: true, mil: false, radiusNm: 6 })).toEqual({
        [USER_ALERT_LOCATION_ID]: { civil: true, mil: false, radiusNm: 6 },
      })
    })

    it('defaults the radius of the single configuration to 10 NM', () => {
      expect(parseStoredOverheadAlerts({ mil: true })).toEqual({
        [USER_ALERT_LOCATION_ID]: { civil: false, mil: true, radiusNm: 10 },
      })
    })
  })

  describe('loadOverheadAlertsFromConfig', () => {
    it('adopts air.overheadAlerts from the backend', async () => {
      const stored = { user: { civil: false, mil: true, radiusNm: 3 } }
      vi.spyOn(settingsApi, 'getNamespace').mockResolvedValue({ overheadAlerts: stored })
      const store = useAirStore()
      await store.loadOverheadAlertsFromConfig()
      expect(settingsApi.getNamespace).toHaveBeenCalledWith('air')
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID)).toEqual(stored.user)
    })

    it('keeps the local settings when the backend has none', async () => {
      vi.spyOn(settingsApi, 'getNamespace').mockResolvedValue(null)
      const store = useAirStore()
      store.setOverheadAlert(USER_ALERT_LOCATION_ID, { civil: true })
      await store.loadOverheadAlertsFromConfig()
      expect(store.overheadAlertFor(USER_ALERT_LOCATION_ID).civil).toBe(true)
    })
  })
})

describe('air store aircraft icon style', () => {
  const STORAGE_KEY = 'sentinel_air_aircraftIconStyle'

  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('recognises only the two styles', () => {
    expect(isAircraftIconStyle('arrow')).toBe(true)
    expect(isAircraftIconStyle('silhouette')).toBe(true)
    for (const value of ['ARROW', 'sideways', '', null, undefined, 1, {}]) {
      expect(isAircraftIconStyle(value)).toBe(false)
    }
  })

  it('starts on arrows', () => {
    expect(useAirStore().aircraftIconStyle).toBe('arrow')
  })

  it('remembers the style across reloads', () => {
    useAirStore().setAircraftIconStyle('silhouette')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toBe('silhouette')
    setActivePinia(createPinia())
    expect(useAirStore().aircraftIconStyle).toBe('silhouette')
  })

  it('ignores a stored value that is not a style', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify('sideways'))
    expect(useAirStore().aircraftIconStyle).toBe('arrow')
  })

  it('adopts a valid style from the config and ignores anything else', () => {
    const store = useAirStore()
    store.hydrateAircraftIconStyle('silhouette')
    expect(store.aircraftIconStyle).toBe('silhouette')
    store.hydrateAircraftIconStyle('sideways')
    store.hydrateAircraftIconStyle(undefined)
    expect(store.aircraftIconStyle).toBe('silhouette')
  })

  it('re-reads the style from the config database', async () => {
    vi.spyOn(settingsApi, 'getNamespace').mockResolvedValue({
      [AIRCRAFT_ICON_STYLE_SETTING]: 'silhouette',
    })
    const store = useAirStore()
    await store.hydrateAircraftIconStyleFromDb()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('air')
    expect(store.aircraftIconStyle).toBe('silhouette')
  })

  it('keeps the current style when the database has no air settings', async () => {
    vi.spyOn(settingsApi, 'getNamespace').mockResolvedValue(null)
    const store = useAirStore()
    store.setAircraftIconStyle('silhouette')
    await store.hydrateAircraftIconStyleFromDb()
    expect(store.aircraftIconStyle).toBe('silhouette')
  })
})
