/**
 * Test factories for APRS entries and messages, shared by the Comms specs so
 * each builds a complete, type-correct value and overrides only what it tests.
 * Excluded from coverage (src/testing/**).
 */
import type { AprsMessage, AprsRoute, AprsRouteHop, AprsStation } from '../stores/comms'

/** A fixed local time the factories stamp as "heard", so formatted times are stable. */
export const APRS_FIXTURE_HEARD_MS = new Date(2026, 10, 20, 9, 5, 7).getTime()

/** A heard station with a full position report and no weather or telemetry. */
export function aprsStationFixture(overrides: Partial<AprsStation> = {}): AprsStation {
  return {
    callsign: 'M0ABC-9',
    latitude: 54.970123,
    longitude: -1.613456,
    symbol: '/>',
    comment: 'Rolling north',
    course: 12.4,
    speed: 63.6,
    altitude: 120.2,
    path: 'WIDE1-1,WIDE2-1',
    raw: 'M0ABC-9>APRS:!x',
    last_heard_ms: APRS_FIXTURE_HEARD_MS,
    kind: 'station',
    owner: null,
    weather: null,
    weather_ms: null,
    telemetry: null,
    telemetry_ms: null,
    routes: [],
    ...overrides,
  }
}

/** A digipeater on a route, placed at 51.6, -0.4 unless overridden. */
export function aprsHopFixture(overrides: Partial<AprsRouteHop> = {}): AprsRouteHop {
  return { callsign: 'MB7UAA', gateway: false, latitude: 51.6, longitude: -0.4, ...overrides }
}

/** A route heard with the fixture station, over the given relays (none: heard direct). */
export function aprsRouteFixture(
  hops: AprsRouteHop[] = [],
  overrides: Partial<AprsRoute> = {},
): AprsRoute {
  return { path: '', hops, last_heard_ms: APRS_FIXTURE_HEARD_MS, ...overrides }
}

/** A message from M0ABC-9 to G0XYZ, not yet acknowledged. */
export function aprsMessageFixture(overrides: Partial<AprsMessage> = {}): AprsMessage {
  return {
    id: 1,
    kind: 'message',
    sender: 'M0ABC-9',
    addressee: 'G0XYZ',
    message_id: '42',
    bulletin_id: null,
    bulletin_group: null,
    text: 'Meet on S20',
    acknowledged: false,
    path: 'WIDE1-1',
    raw: 'M0ABC-9>APRS::G0XYZ    :Meet on S20{42',
    first_heard_ms: APRS_FIXTURE_HEARD_MS,
    last_heard_ms: APRS_FIXTURE_HEARD_MS,
    ...overrides,
  }
}
