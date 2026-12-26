import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { api } from '@/lib/api'
import type { DailyLimits, WalletEntry } from './types'

/** Shared owner snapshot so every chip and the wallet sheet agree. The server is the only source of truth. */
interface State {
  balance: number | null
  entries: WalletEntry[]
  next: number | null
  limits: DailyLimits | null
  loading: boolean
  failed: boolean
}
let state: State = { balance: null, entries: [], next: null, limits: null, loading: false, failed: false }
const listeners = new Set<() => void>()
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach(l => l()) }

let inflight: Promise<void> | null = null
/** Reloads the newest page, and today's counters when asked. Concurrent calls share one request. */
export function refreshWallet(withLimits = false): Promise<void> {
  if (inflight && !withLimits) return inflight
  set({ loading: true })
  inflight = (async () => {
    try {
      const [w, limits] = await Promise.all([api.wallet(null, 20), withLimits ? api.dailyLimits() : Promise.resolve(state.limits)])
      set({ balance: w.balance, entries: w.entries, next: w.next_cursor, limits, failed: false })
    } catch {
      set({ failed: true })
    } finally {
      set({ loading: false })
      inflight = null
    }
  })()
  return inflight
}

export async function loadOlder() {
  if (state.next == null) return
  try {
    const w = await api.wallet(state.next, 20)
    const seen = new Set(state.entries.map(e => e.seq))
    set({ entries: [...state.entries, ...w.entries.filter(e => !seen.has(e.seq))], next: w.next_cursor, failed: false })
  } catch {
    set({ failed: true })
  }
}

export function useWallet(enabled: boolean) {
  const s = useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => state)
  useEffect(() => {
    if (!enabled) return
    void refreshWallet()
    const onVisible = () => { if (!document.hidden) void refreshWallet() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [enabled])
  const refresh = useCallback((withLimits = true) => refreshWallet(withLimits), [])
  return { ...s, refresh }
}

/** Test hook: resets the shared snapshot. */
export function resetWalletForTests() { state = { balance: null, entries: [], next: null, limits: null, loading: false, failed: false }; inflight = null }
