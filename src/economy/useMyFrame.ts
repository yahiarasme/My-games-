import { useEffect, useSyncExternalStore } from 'react'
import { api } from '@/lib/api'

/** The caller's own equipped frame id, mirrored from the server (null = free default avatar). */
let frame: string | null = null
let loaded = false
const listeners = new Set<() => void>()
export function setMyFrame(next: string | null) {
  loaded = true
  if (next === frame) return
  frame = next
  listeners.forEach(l => l())
}

export function useMyFrame(enabled: boolean): string | null {
  useEffect(() => {
    if (!enabled || loaded) return
    // Disabled shop or offline simply leaves the plain avatar.
    api.catalog().then(c => setMyFrame(c.equipped.frame)).catch(() => {})
  }, [enabled])
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => (enabled ? frame : null))
}
