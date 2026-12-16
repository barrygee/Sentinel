import type { useNotificationsStore } from '@sentinel/shell-api/stores/notifications'
import type { useTrackingStore } from '@sentinel/shell-api/stores/tracking'
import type { useAirStore } from '../stores/air'
import type { useAirNotifStore } from '../stores/airNotif'

export type NotificationsStore = ReturnType<typeof useNotificationsStore>
export type TrackingStore = ReturnType<typeof useTrackingStore>
export type AirStore = ReturnType<typeof useAirStore>
export type AirNotifStore = ReturnType<typeof useAirNotifStore>
