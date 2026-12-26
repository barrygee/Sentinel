import { onScopeDispose } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'

export const MESH_MESSAGES_POLL_MS = 5_000
/** The most the API gives at once. */
const MESSAGE_LIMIT = 500

/** Keep the messages and the radio's channels and contacts up to date while the caller is on show. */
export function useMeshMessages(api: Pick<MeshApi, 'listMessages' | 'getSending'>): {
  read: () => Promise<void>
} {
  const store = useMeshMessagesStore()
  let latestRead = 0

  async function read(): Promise<void> {
    const thisRead = ++latestRead
    try {
      const [messages, sending] = await Promise.all([
        api.listMessages({ limit: MESSAGE_LIMIT }),
        api.getSending(),
      ])
      // An answer overtaken by a later read is out of date.
      if (thisRead !== latestRead) return
      store.messages = messages
      store.sending = sending
      store.readState = 'read'
    } catch {
      // What was read before stays on show.
      if (thisRead === latestRead && store.readState === 'reading') store.readState = 'failed'
    }
  }

  void read()
  const pollTimer = setInterval(() => void read(), MESH_MESSAGES_POLL_MS)
  onScopeDispose(() => clearInterval(pollTimer))
  return { read }
}
