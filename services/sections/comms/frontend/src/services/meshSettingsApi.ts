import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Save one of COMMS's mesh settings. Unlike `settingsApi.put`, which ignores a
 * refusal, this reports it, so a value the backend won't take isn't shown as saved.
 *
 * @param settingName what is being saved, for the messages: "the brokers"
 * @throws Error with the backend's reason
 */
export async function saveMeshSetting(
  key: 'meshBrokers' | 'meshCompanion',
  value: unknown,
  settingName: string,
): Promise<void> {
  let response: Response
  try {
    response = await fetch(`/api/settings/comms/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    })
  } catch {
    throw new Error(`Could not reach Sentinel to save ${settingName}.`)
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown } | null
    throw new Error(
      typeof body?.detail === 'string' ? body.detail : `Sentinel refused ${settingName}.`,
    )
  }
  settingsApi.notifySettingsChanged()
}
