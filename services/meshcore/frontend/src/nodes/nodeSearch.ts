import type { MeshNode } from '../api/meshTypes'

/**
 * The nodes whose name contains `text`, or whose key starts with it, latest
 * active first. Every node when `text` is blank.
 */
export function searchNodes(nodes: Iterable<MeshNode>, text: string): MeshNode[] {
  const wanted = text.trim().toLowerCase()
  return [...nodes]
    .filter(
      ({ name, publicKey }) =>
        publicKey.startsWith(wanted) || (name?.toLowerCase().includes(wanted) ?? false),
    )
    .sort((first, second) => second.lastActiveAt - first.lastActiveAt)
}
