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

/** The same memory without a render: true the first time this tab asks about an event, and never again. */
const memory = new Set<string>()
export function takeFirstSeen(eventKey: string): boolean {
  const seen = read()
  // Storage can be disabled: the page's own memory still stops a remount from playing it twice.
  if (seen.has(eventKey) || memory.has(eventKey)) return false
  seen.add(eventKey)
  memory.add(eventKey)
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...seen].slice(-200)))
  } catch {
    /* ignore */
  }
  return true
}

/** Whether this tab has already taken the event, without taking it. */
export const peekSeen = (eventKey: string) => memory.has(eventKey) || read().has(eventKey)
