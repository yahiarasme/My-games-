import { useEffect, useState } from 'react'

const KEY = 'lamma-seen'

function read(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/**
 * True the first time this tab renders an event (e.g. a round reveal).
 * After a refresh or reconnect the latest state renders immediately instead of
 * replaying celebrations (plan.md §17).
 */
export function useFirstSeen(eventKey: string | null | undefined): boolean {
  const [first] = useState(() => Boolean(eventKey) && !read().has(eventKey!))
  useEffect(() => {
    if (!eventKey) return
    const seen = read()
    if (seen.has(eventKey)) return
    seen.add(eventKey)
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...seen].slice(-200)))
    } catch {
      /* ignore */
    }
  }, [eventKey])
  return first
}
