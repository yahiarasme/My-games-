import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/errors'
import type { AdAttempt } from '../types'
import type { AdOutcome } from './providers'

const auth = vi.hoisted(() => ({ session: null as { user: { id: string } } | null, notify: (_e: string, _s: unknown) => {} }))
vi.mock('@/lib/supabase', () => ({
  ensureSession: async () => {},
  supabase: { auth: {
    getSession: async () => ({ data: { session: auth.session }, error: null }),
    onAuthStateChange: (cb: (e: string, s: unknown) => void) => { auth.notify = cb },
  } },
}))
const api = vi.hoisted(() => ({ ads: vi.fn(), beginAd: vi.fn(), adAttempt: vi.fn(), confirmAd: vi.fn(), cancelAd: vi.fn(), wallet: vi.fn(), dailyLimits: vi.fn() }))
vi.mock('@/lib/api', () => ({ api }))
const ad = vi.hoisted(() => ({ prepare: vi.fn(), end: (_o: string) => {} }))
vi.mock('./providers', () => ({ PROVIDERS: { fake: ad.prepare } }))

const signIn = (id: string) => { auth.session = { user: { id } }; auth.notify('SIGNED_IN', auth.session) }
const attempt = (extra: Partial<AdAttempt> = {}): AdAttempt => ({
  attempt_id: 'a1', placement: 'direct', receipt_id: null, amount: 20, provider: 'fake', confirm: 'client',
  status: 'reserved', expires_at: '', balance: 0, ...extra,
})
const flush = () => vi.advanceTimersByTimeAsync(0)
const store = new Map<string, string>()

async function boot() {
  vi.resetModules()
  signIn('user-a')
  const s = await import('./adStore')
  const sync = await import('../ownerSync')
  signIn('user-a')
  return { ...s, ...sync }
}
/** Asks for an ad, starts it and ends it with the given outcome. */
async function watch(s: Awaited<ReturnType<typeof boot>>, outcome: AdOutcome, receipt?: string) {
  await s.requestAd(receipt ? 'double' : 'direct', receipt)
  expect(s.getAds().phase).toBe('ready')
  void s.startAd()
  expect(s.getAds().phase).toBe('playing')
  ad.end(outcome)
  await flush()
}

beforeEach(() => {
  vi.useFakeTimers()
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
  for (const f of Object.values(api)) f.mockReset()
  api.ads.mockResolvedValue({ enabled: true, amount: 20, limit: 5, remaining: 5, open: [] })
  api.wallet.mockRejectedValue(new ApiError('network'))
  api.dailyLimits.mockRejectedValue(new ApiError('network'))
  api.beginAd.mockResolvedValue(attempt())
  api.cancelAd.mockResolvedValue(attempt({ status: 'canceled' }))
  ad.prepare.mockReset().mockResolvedValue((onPlay: () => void) => new Promise(r => { ad.end = r; onPlay() }))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('rewarded ads', () => {
  it('shows the reward and balance only after the server confirms', async () => {
    const s = await boot()
    let answer!: (a: AdAttempt) => void
    api.confirmAd.mockReturnValue(new Promise(r => { answer = r }))
    await watch(s, 'viewed')
    expect(s.getAds().phase).toBe('pending')
    expect(s.getBalance()).toBeNull()
    answer(attempt({ status: 'credited', balance: 95 }))
    await flush()
    expect(s.getAds().phase).toBe('credited')
    expect(s.getBalance()).toBe(95)
    expect(store.size).toBe(0)
  })

  it('gives the slot back and never confirms when the ad is closed early', async () => {
    const s = await boot()
    await watch(s, 'dismissed')
    expect(s.getAds().phase).toBe('canceled')
    expect(api.cancelAd).toHaveBeenCalledWith('a1')
    expect(api.confirmAd).not.toHaveBeenCalled()
  })

  it('gives the slot back when there is no ad to show', async () => {
    const s = await boot()
    ad.prepare.mockResolvedValue(null)
    await s.requestAd('direct')
    await flush()
    expect(s.getAds().phase).toBe('retry')
    expect(api.cancelAd).toHaveBeenCalledTimes(1)
  })

  it('tells offline and used up quota apart', async () => {
    const s = await boot()
    api.beginAd.mockRejectedValueOnce(new ApiError('network'))
    await s.requestAd('direct')
    expect(s.getAds().phase).toBe('offline')
    api.beginAd.mockRejectedValueOnce(new ApiError('ad_limit'))
    await s.requestAd('direct')
    expect(s.getAds().phase).toBe('quota')
  })

  it('keeps confirming a watched ad after the connection drops', async () => {
    const s = await boot()
    api.confirmAd.mockRejectedValueOnce(new ApiError('network')).mockResolvedValue(attempt({ status: 'credited', balance: 20 }))
    await watch(s, 'viewed')
    expect(s.getAds().phase).toBe('pending')
    await vi.advanceTimersByTimeAsync(1000)
    expect(s.getAds().phase).toBe('credited')
    expect(api.confirmAd).toHaveBeenCalledTimes(2)
  })

  it('confirms a watched ad after a reload, for the same player only', async () => {
    let s = await boot()
    api.confirmAd.mockRejectedValue(new ApiError('network'))
    await watch(s, 'viewed')
    vi.clearAllTimers()
    api.confirmAd.mockReset().mockResolvedValue(attempt({ status: 'credited', balance: 20 }))
    api.adAttempt.mockResolvedValue(attempt())
    s = await boot()
    signIn('user-b')
    await s.refreshAds(); await flush()
    expect(api.confirmAd).not.toHaveBeenCalled()
    signIn('user-a')
    await s.refreshAds(); await flush()
    expect(api.confirmAd).toHaveBeenCalledWith('a1')
    expect(s.getAds().phase).toBe('credited')
  })

  it('only asks, never claims, when the provider confirms to the server', async () => {
    const s = await boot()
    const mine = { confirm: 'callback' as const, placement: 'double' as const, receipt_id: 'r1', amount: 30 }
    api.beginAd.mockResolvedValue(attempt(mine))
    api.adAttempt.mockResolvedValueOnce(attempt(mine)).mockResolvedValue(attempt({ ...mine, status: 'credited' }))
    await watch(s, 'viewed', 'r1')
    expect(s.getAds().phase).toBe('pending')
    await vi.advanceTimersByTimeAsync(1000)
    expect(s.getAds()).toMatchObject({ phase: 'credited', doubled: ['r1'] })
    expect(api.confirmAd).not.toHaveBeenCalled()
  })

  it('drops everything when another player signs in mid-ad', async () => {
    const s = await boot()
    await s.requestAd('direct')
    const done = s.startAd()
    signIn('user-b')
    ad.end('viewed')
    await done; await flush()
    expect(s.getAds()).toMatchObject({ phase: 'idle', attempt: null })
    expect(api.confirmAd).not.toHaveBeenCalled()
  })

  it('frees a slot reserved after the player already backed out', async () => {
    const s = await boot()
    let answer!: (a: AdAttempt) => void
    api.beginAd.mockReturnValue(new Promise(r => { answer = r }))
    const asked = s.requestAd('direct')
    await flush()
    s.dismissAd()
    answer(attempt())
    await asked; await flush()
    expect(api.cancelAd).toHaveBeenCalledWith('a1')
    expect(s.getAds().phase).toBe('idle')
  })
})
