export type ErrorSource = 'window' | 'promise' | 'react' | 'api'

/** Failures that are the player's connection or browser, not our code. Not worth a row. */
const NOISE = /ResizeObserver loop|Failed to fetch|NetworkError|Load failed|network request failed|AbortError|signal timed out|^Script error\.?$|Non-Error promise rejection/i
const FOREIGN = /(chrome|moz|safari)-extension:\/\//

function hash(text: string) {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

/** Same bug, same fingerprint: line numbers and build hashes are removed so one release's bug does not split in two. */
export function fingerprint(source: ErrorSource, message: string, stack?: string) {
  const frames = (stack ?? '').split('\n').slice(1, 3).join('|')
  const clean = (s: string) => s.replace(/-[\w-]{6,}\.(js|css)/g, '.$1').replace(/:\d+(:\d+)?/g, '').replace(/[0-9a-f-]{36}/g, 'id')
  return hash(`${source}|${clean(message)}|${clean(frames)}`)
}

export function isNoise(message: string, stack?: string) {
  return NOISE.test(message) || FOREIGN.test(stack ?? '')
}
