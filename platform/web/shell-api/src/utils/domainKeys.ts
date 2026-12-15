const _offgridKey: Record<string, string> = {
  air: 'offgridDataSourceURL',
}

/** The setting holding a section's online source URL. Every section with one uses the same key. */
export function onlineKey(_ns: string): string {
  return 'onlineUrl'
}

export function offgridKey(ns: string): string {
  return _offgridKey[ns] ?? 'offgridSource'
}
