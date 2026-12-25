import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { readMeshBrokers, type MeshBroker } from '../constants/meshBrokers'

const MESH_BROKERS_URL = '/api/settings/comms/meshBrokers'

/** The saved brokers, or null when the settings can't be read. */
export async function loadMeshBrokers(): Promise<MeshBroker[] | null> {
  const settings = await settingsApi.getNamespace('comms')
  return settings && readMeshBrokers(settings.meshBrokers)
}

/**
 * Save the broker list. Unlike `settingsApi.put`, which ignores a refusal, this
 * reports it, so a list the backend won't take isn't shown as saved.
 *
 * @throws Error with the backend's reason
 */
export async function saveMeshBrokers(brokers: readonly MeshBroker[]): Promise<void> {
  let response: Response
  try {
    response = await fetch(MESH_BROKERS_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: brokers }),
    })
  } catch {
    throw new Error('Could not reach Sentinel to save the brokers.')
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null
    throw new Error(
      typeof body?.detail === 'string' ? body.detail : 'Sentinel refused the broker list.',
    )
  }
  settingsApi.notifySettingsChanged()
}
