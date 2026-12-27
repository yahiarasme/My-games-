import { useEffect, useSyncExternalStore } from 'react'
import { api } from '@/lib/api'
import { toApiError } from '@/lib/errors'
import { confirmBalance, getOwner, onOwnerChange, ownerRead, ownerWrite, useOwner } from '../ownerSync'
import type { AdAttempt, AdPlacement, AdsState } from '../types'
import { refreshWallet } from '../useWallet'
import { PROVIDERS, type StartAd } from './providers'

/**
 * One rewarded ad at a time, independent of any screen: the host may start the next match while an ad
 * plays, and the credit still lands on the receipt it was opened from. The server owns the quota, the
 * amount and the credit. Nothing here shows a reward before the server confirms it.
 */
export type AdPhase =
  | 'idle' | 'loading' | 'ready' | 'playing' // before the outcome
  | 'pending' // watched, waiting for the server
  | 'credited' | 'canceled' | 'retry' | 'offline' | 'quota'
export interface AdView {
  offer: AdsState | null
  phase: AdPhase
  placement: AdPlacement | null
  receipt: string | null
  attempt: AdAttempt | null
  /** Receipts doubled since the page opened. */
  doubled: readonly string[]
}

const EMPTY: AdView = { offer: null, phase: 'idle', placement: null, receipt: null, attempt: null, doubled: [] }
const DONE_KEY = 'fakka-ad-watched'
/** Bounded waits between checks while a watched ad is not confirmed yet. */
const RETRY_S = [1, 2, 4, 8, 15, 30, 60, 60]

let state = EMPTY
let run = 0
let start: StartAd | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const set = (patch: Partial<AdView>) => { state = { ...state, ...patch }; listeners.forEach(l => l()) }
onOwnerChange(() => { run++; start = null; clearTimeout(timer); set(EMPTY) })

export const getAds = () => state
const isBusy = () => ['loading', 'ready', 'playing', 'pending'].includes(state.phase)

/** A watched ad survives a reload or a lost connection. */
const remember = (id: string | null) => {
  try {
    if (id) localStorage.setItem(DONE_KEY, JSON.stringify({ id, owner: getOwner() }))
    else localStorage.removeItem(DONE_KEY)
  } catch { /* Without storage only a reload in this short gap loses the ad. */ }
}
const remembered = (): string | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(DONE_KEY) ?? 'null') as { id: string; owner: string } | null
    return saved && saved.owner === getOwner() ? saved.id : null
  } catch { return null }
}

export async function refreshAds() {
  try {
    const r = await ownerRead(() => api.ads())
    if (!r) return
    set({ offer: r.value })
    const id = remembered()
    if (id && !isBusy()) void confirm(id, ++run)
  } catch { /* No offer is shown until it loads. */ }
}

/** Reserves a slot and finds an ad. The player then starts it with startAd, from their own tap. */
export async function requestAd(placement: AdPlacement, receipt: string | null = null) {
  if (isBusy()) return
  const mine = ++run
  set({ phase: 'loading', placement, receipt, attempt: null })
  let attempt: AdAttempt
  try {
    const r = await ownerWrite(() => api.beginAd(placement, receipt), () => {})
    if (!r) return
    attempt = r.value
  } catch (e) {
    if (mine !== run) return
    const { code } = toApiError(e)
    if (code === 'already_doubled' && receipt) { settled(receipt); return }
    set({ phase: code === 'network' ? 'offline' : code === 'ad_limit' ? 'quota' : 'retry' })
    if (code === 'ads_disabled') set({ offer: { enabled: false } })
    return
  }
  // The player closed the sheet while the slot was being reserved.
  if (mine !== run) { release(attempt.attempt_id); return }
  set({ attempt })
  const show = await (PROVIDERS[attempt.provider]?.() ?? null)?.catch(() => null) ?? null
  if (mine !== run) return
  if (!show) { release(attempt.attempt_id); set({ phase: 'retry' }); return }
  start = show
  set({ phase: 'ready' })
}

export async function startAd() {
  const { attempt } = state
  if (state.phase !== 'ready' || !start || !attempt) return
  const mine = run
  const show = start
  start = null
  const outcome = await show(() => { if (mine === run) set({ phase: 'playing' }) }).catch(() => 'nofill' as const)
  if (mine !== run) return
  if (outcome === 'viewed') {
    remember(attempt.attempt_id)
    await confirm(attempt.attempt_id, mine)
  } else {
    release(attempt.attempt_id)
    set({ phase: outcome === 'dismissed' ? 'canceled' : 'retry' })
  }
}

/** Changed their mind before the ad started. */
export function dismissAd() {
  if (state.phase !== 'loading' && state.phase !== 'ready') return
  run++
  start = null
  if (state.attempt) release(state.attempt.attempt_id)
  set({ phase: 'idle', attempt: null })
}

function release(id: string) {
  // Best effort: an unreleased slot frees itself when it expires.
  void ownerWrite(() => api.cancelAd(id), () => {}).catch(() => {}).then(() => refreshAds())
}

function settled(receipt: string | null) {
  set({ phase: 'credited', ...(receipt ? { doubled: [...state.doubled.filter(d => d !== receipt), receipt] } : {}) })
  void refreshWallet(true)
}

async function confirm(id: string, mine: number, tries = 0): Promise<void> {
  clearTimeout(timer)
  set({ phase: 'pending' })
  let result: AdAttempt | null = null
  try {
    // Where a provider callback pays, the browser only asks whether it arrived.
    const known = state.attempt?.attempt_id === id ? state.attempt : (await ownerRead(() => api.adAttempt(id)))?.value
    if (mine !== run || !known) return
    const r = known.confirm === 'client'
      ? await ownerWrite(() => api.confirmAd(id), done => confirmBalance(done.value.balance, done.at))
      : await ownerRead(() => api.adAttempt(id))
    if (mine !== run || !r) return
    result = r.value
  } catch (e) {
    if (mine !== run) return
    if (toApiError(e).code === 'invalid_request') { remember(null); set({ phase: 'retry' }); return }
  }
  if (result && result.status !== 'reserved') {
    remember(null)
    set({ attempt: result, placement: result.placement, receipt: result.receipt_id })
    if (result.status === 'credited') settled(result.receipt_id)
    else set({ phase: 'retry' })
    void refreshAds()
    return
  }
  // Out of tries: the watched ad stays remembered and is checked again on the next visit.
  if (tries >= RETRY_S.length) set({ phase: 'retry' })
  else timer = setTimeout(() => { if (mine === run) void confirm(id, mine, tries + 1) }, RETRY_S[tries] * 1000)
}

/** Back online or back to the tab: check a waiting ad now instead of at the next step. */
export function resumeAds() {
  if (state.phase === 'pending') { const id = remembered(); if (id) void confirm(id, run) }
  else if (state.offer?.enabled !== false) void refreshAds()
}

export function useAds(enabled: boolean): AdView {
  const view = useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, getAds)
  const owner = useOwner()
  useEffect(() => {
    if (!enabled || owner === null) return
    void refreshAds()
    const onVisible = () => { if (!document.hidden) resumeAds() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', resumeAds)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', resumeAds)
    }
  }, [enabled, owner])
  return view
}
