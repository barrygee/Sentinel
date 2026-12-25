import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import {
  readMeshCompanion,
  storedMeshCompanion,
  type MeshCompanion,
} from '../constants/meshCompanion'
import { saveMeshSetting } from './meshSettingsApi'

/** The saved companion radio (null for none), or undefined when the settings can't be read. */
export async function loadMeshCompanion(): Promise<MeshCompanion | null | undefined> {
  const settings = await settingsApi.getNamespace('comms')
  return settings ? readMeshCompanion(settings.meshCompanion) : undefined
}

/**
 * Save the companion radio, or null to remove it.
 *
 * @throws Error with the backend's reason
 */
export function saveMeshCompanion(companion: MeshCompanion | null): Promise<void> {
  const stored = companion && storedMeshCompanion(companion)
  return saveMeshSetting('meshCompanion', stored, 'the companion radio')
}
