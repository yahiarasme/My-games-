import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { api } from '@/lib/api'
import { confirmBalance, onOwnerChange, ownerRead, useBalance, useOwner } from './ownerSync'
import type { DailyLimits, WalletEntry } from './types'

/** Shared owner snapshot so every chip and the wallet sheet agree. The server is the only source of truth. */
interface State {
  unlimited: boolean
  entries: WalletEntry[]
  next: number | null
  limits: DailyLimits | null
  loading: boolean
  failed: boolean
}
const EMPTY: State = { unlimited: false, entries: [], next: null, limits: null, loading: false, failed: false }
let state = EMPTY
let appliedAt = 0
let running = 0
const listeners = new Set<() => void>()
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach(l => l()) }
onOwnerChange(() => { appliedAt = 0; running++; set(EMPTY) })

/** Reloads the newest page, and today's counters when asked. */
export async function refreshWallet(withLimits = false): Promise<void> {
  const run = ++running
  set({ loading: true })
  try {
    const r = await ownerRead(() => Promise.all([api.wallet(null, 20), withLimits ? api.dailyLimits() : null]))
    if (r && r.at > appliedAt) {
      const [w, limits] = r.value
      appliedAt = r.at
      confirmBalance(w.balance, r.at)
      set({ unlimited: w.unlimited === true, entries: w.entries, next: w.next_cursor, limits: limits ?? state.limits, failed: false })
    } else if (r?.value[1] && !state.limits) set({ limits: r.value[1] })
  } catch {
    if (run === running) set({ failed: true })
  } finally {
    if (run === running) set({ loading: false })
  }
}

export async function loadOlder() {
  const cursor = state.next
  if (cursor == null) return
  try {
    const r = await ownerRead(() => api.wallet(cursor, 20))
    // A refresh or another tap may have moved the page this one continues.
    if (!r || state.next !== cursor) return
    const seen = new Set(state.entries.map(e => e.seq))
    set({ entries: [...state.entries, ...r.value.entries.filter(e => !seen.has(e.seq))], next: r.value.next_cursor, failed: false })
  } catch {
    if (state.next === cursor) set({ failed: true })
  }
}

export function useWallet(enabled: boolean) {
  const s = useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => state)
  const owner = useOwner()
  const balance = useBalance()
  useEffect(() => {
    if (!enabled || owner === null) return
    void refreshWallet()
    const onVisible = () => { if (!document.hidden) void refreshWallet() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [enabled, owner])
  const refresh = useCallback((withLimits = true) => refreshWallet(withLimits), [])
  return { ...s, balance: s.unlimited ? Infinity : balance, refresh }
}
