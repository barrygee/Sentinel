import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { readMeshBrokers, type MeshBroker } from '../constants/meshBrokers'
import { saveMeshSetting } from './meshSettingsApi'

/** The saved brokers, or null when the settings can't be read. */
export async function loadMeshBrokers(): Promise<MeshBroker[] | null> {
  const settings = await settingsApi.getNamespace('comms')
  return settings && readMeshBrokers(settings.meshBrokers)
}

/**
 * Save the broker list.
 *
 * @throws Error with the backend's reason
 */
export function saveMeshBrokers(brokers: readonly MeshBroker[]): Promise<void> {
  return saveMeshSetting('meshBrokers', brokers, 'the broker list')
}
