import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/errors'
import type { CatalogSnapshot, PurchaseResult, WalletSnapshot } from './types'

type Session = { user: { id: string } } | null
const auth = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  notify: (_e: string, _s: unknown) => {},
}))
vi.mock('@/lib/supabase', () => ({
  ensureSession: async () => {},
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: auth.session }, error: null }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => { auth.notify = cb },
    },
  },
}))
const api = vi.hoisted(() => ({ catalog: vi.fn(), purchaseItem: vi.fn(), equipItem: vi.fn(), wallet: vi.fn(), dailyLimits: vi.fn() }))
vi.mock('@/lib/api', () => ({ api }))

const signIn = (id: string | null) => {
  auth.session = (id ? { user: { id } } : null) as Session
  auth.notify(id ? 'SIGNED_IN' : 'SIGNED_OUT', auth.session)
}

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b })
  return { promise, resolve, reject }
}
const flush = () => new Promise(r => setTimeout(r))

function catalog(balance: number, owned: string[] = [], frame: string | null = null, version = 1): CatalogSnapshot {
  return {
    balance,
    equipped: { frame, title: null },
    items: ['frame-tea', 'frame-nile'].map(sku => ({
      sku, slot: 'frame', name: sku, tier: 'standard', price: 75, version, owned: owned.includes(sku), equipped: sku === frame,
    })),
  }
}
const receipt = (balance: number, extra: Partial<PurchaseResult> = {}): PurchaseResult => ({
  replayed: false, sku: 'frame-tea', balance,
  receipt: { receipt_id: 'r', seq: 2, delta: -75, price: 75, balance_after: balance, posted_at: '' }, ...extra,
})
const wallet = (balance: number): WalletSnapshot => ({ balance, entries: [], next_cursor: null })
const lost = () => new ApiError('network')

// Fresh modules per test: the mirrors are module state on purpose.
async function boot(first: CatalogSnapshot) {
  vi.resetModules()
  signIn('user-a')
  const store = await import('./catalogStore')
  const sync = await import('./ownerSync')
  const w = await import('./useWallet')
  signIn('user-a')
  api.catalog.mockResolvedValueOnce(first)
  await store.loadCatalog()
  const view = () => {
    const c = store.getCatalog()
    return { balance: sync.getBalance(), owned: c.items.filter(i => i.owned).map(i => i.sku), frame: c.frame, status: c.status }
  }
  return { ...store, ...w, view }
}

beforeEach(() => { for (const f of Object.values(api)) f.mockReset() })

describe('purchase', () => {
  it('shows the confirmed balance and ownership when the refresh after it fails', async () => {
    const s = await boot(catalog(80))
    api.purchaseItem.mockResolvedValue(receipt(5))
    api.catalog.mockRejectedValue(lost())
    expect(await s.buyFrame('frame-tea')).toBe(true)
    await flush()
    expect(api.catalog).toHaveBeenCalledTimes(2)
    expect(s.view()).toEqual({ balance: 5, owned: ['frame-tea'], frame: null, status: 'ready' })
  })

  it('does not wait for the refresh before confirming', async () => {
    const s = await boot(catalog(80))
    api.purchaseItem.mockResolvedValue(receipt(5))
    api.catalog.mockReturnValue(new Promise(() => {}))
    expect(await s.buyFrame('frame-tea')).toBe(true)
    expect(s.view().balance).toBe(5)
  })

  it('uses the current wallet balance of a replay, not the older balance on its receipt', async () => {
    const s = await boot(catalog(80))
    const replay = receipt(35, { replayed: true })
    replay.receipt.balance_after = 5
    api.purchaseItem.mockResolvedValue(replay)
    api.catalog.mockRejectedValue(lost())
    await s.buyFrame('frame-tea')
    expect(s.view().balance).toBe(35)
  })

  it('finds out from the server that a purchase with a lost response went through', async () => {
    const s = await boot(catalog(80))
    api.purchaseItem.mockRejectedValue(lost())
    api.catalog.mockResolvedValue(catalog(5, ['frame-tea']))
    expect(await s.buyFrame('frame-tea')).toBe(true)
    expect(s.view()).toMatchObject({ balance: 5, owned: ['frame-tea'] })
  })

  it('retries with the same request id when the response and the refresh are both lost', async () => {
    const s = await boot(catalog(80))
    api.purchaseItem.mockRejectedValueOnce(lost())
    api.catalog.mockRejectedValue(lost())
    await expect(s.buyFrame('frame-tea')).rejects.toMatchObject({ code: 'network' })
    expect(s.view()).toMatchObject({ balance: 80, owned: [] }) // nothing confirmed, nothing invented
    api.purchaseItem.mockResolvedValueOnce(receipt(5, { replayed: true }))
    expect(await s.buyFrame('frame-tea')).toBe(true)
    const [first, second] = api.purchaseItem.mock.calls
    expect(second).toEqual(first)
    expect(s.view()).toMatchObject({ balance: 5, owned: ['frame-tea'] })
  })

  it('uses a new request id after the server refused the first one', async () => {
    const s = await boot(catalog(80))
    api.catalog.mockResolvedValue(catalog(80))
    api.purchaseItem.mockRejectedValueOnce(new ApiError('insufficient_balance')).mockResolvedValueOnce(receipt(5))
    await expect(s.buyFrame('frame-tea')).rejects.toMatchObject({ code: 'insufficient_balance' })
    await s.buyFrame('frame-tea')
    expect(api.purchaseItem.mock.calls[1][2]).not.toBe(api.purchaseItem.mock.calls[0][2])
  })

  it('marks the frame owned when the server says it already is', async () => {
    const s = await boot(catalog(80))
    api.purchaseItem.mockRejectedValue(new ApiError('already_owned'))
    api.catalog.mockRejectedValue(lost())
    await expect(s.buyFrame('frame-tea')).rejects.toMatchObject({ code: 'already_owned' })
    expect(s.view().owned).toEqual(['frame-tea'])
  })
})

describe('titles', () => {
  it('wears a title without touching the frame, and the other way round', async () => {
    const snap = catalog(100, ['frame-tea'], 'frame-tea')
    snap.items.push({ sku: 'title-prince', slot: 'title', name: 'برنس الليلة', tier: 'standard', price: 50, version: 1, owned: true, equipped: false })
    const s = await boot(snap)
    api.catalog.mockRejectedValue(lost())
    api.equipItem.mockResolvedValueOnce({ equipped: { frame: 'frame-tea', title: 'title-prince' } })
    expect(await s.wearTitle('title-prince')).toBe(true)
    await flush()
    expect(api.equipItem).toHaveBeenLastCalledWith('title', 'title-prince')
    expect(s.getCatalog()).toMatchObject({ frame: 'frame-tea', title: 'title-prince' })
    expect(s.getCatalog().items.filter(i => i.equipped).map(i => i.sku).sort()).toEqual(['frame-tea', 'title-prince'])
    api.equipItem.mockResolvedValueOnce({ equipped: { frame: null, title: 'title-prince' } })
    expect(await s.wearFrame(null)).toBe(true)
    await flush()
    expect(s.getCatalog().items.filter(i => i.equipped).map(i => i.sku)).toEqual(['title-prince'])
  })
})

describe('equip and remove', () => {
  it('keeps the confirmed frame when the refresh after it fails', async () => {
    const s = await boot(catalog(5, ['frame-tea', 'frame-nile'], 'frame-nile'))
    api.catalog.mockRejectedValue(lost())
    api.equipItem.mockResolvedValueOnce({ equipped: { frame: 'frame-tea' } })
    expect(await s.wearFrame('frame-tea')).toBe(true)
    await flush()
    expect(s.view().frame).toBe('frame-tea')
    expect(s.getCatalog().items.filter(i => i.equipped).map(i => i.sku)).toEqual(['frame-tea'])
    api.equipItem.mockResolvedValueOnce({ equipped: { frame: null } })
    expect(await s.wearFrame(null)).toBe(true)
    await flush()
    expect(s.view()).toMatchObject({ frame: null, owned: ['frame-tea', 'frame-nile'], balance: 5 })
    expect(s.getCatalog().items.some(i => i.equipped)).toBe(false)
  })

  it('confirms a lost response only when the server shows the requested frame', async () => {
    const s = await boot(catalog(5, ['frame-tea'], null))
    api.equipItem.mockRejectedValue(lost())
    api.catalog.mockResolvedValueOnce(catalog(5, ['frame-tea'], 'frame-tea'))
    expect(await s.wearFrame('frame-tea')).toBe(true)
    api.catalog.mockResolvedValueOnce(catalog(5, ['frame-tea'], null))
    expect(await s.wearFrame(null)).toBe(true)
    api.catalog.mockResolvedValueOnce(catalog(5, ['frame-tea'], null))
    await expect(s.wearFrame('frame-tea')).rejects.toMatchObject({ code: 'network' })
    expect(s.view().frame).toBeNull()
  })

  it('sends overlapping changes one at a time so the last one wins', async () => {
    const s = await boot(catalog(5, ['frame-tea', 'frame-nile'], null))
    api.catalog.mockRejectedValue(lost())
    const one = deferred<unknown>()
    api.equipItem.mockReturnValueOnce(one.promise).mockResolvedValueOnce({ equipped: { frame: null } })
    const a = s.wearFrame('frame-tea')
    const b = s.wearFrame(null)
    await flush()
    expect(api.equipItem).toHaveBeenCalledTimes(1)
    one.resolve({ equipped: { frame: 'frame-tea' } })
    await Promise.all([a, b])
    expect(s.view().frame).toBeNull()
  })
})

describe('stale responses', () => {
  it('drops a catalog read sent before a purchase and answered after it', async () => {
    const s = await boot(catalog(80))
    const old = deferred<CatalogSnapshot>()
    api.catalog.mockReturnValueOnce(old.promise).mockRejectedValue(lost())
    const read = s.loadCatalog()
    await flush()
    api.purchaseItem.mockResolvedValue(receipt(5))
    await s.buyFrame('frame-tea')
    old.resolve(catalog(80))
    await read
    expect(s.view()).toMatchObject({ balance: 5, owned: ['frame-tea'], status: 'ready' })
  })

  it('drops a wallet read sent before a purchase and answered after it', async () => {
    const s = await boot(catalog(80))
    const old = deferred<WalletSnapshot>()
    api.wallet.mockReturnValueOnce(old.promise).mockRejectedValue(lost())
    const read = s.refreshWallet()
    await flush()
    api.purchaseItem.mockResolvedValue(receipt(5))
    api.catalog.mockRejectedValue(lost())
    await s.buyFrame('frame-tea')
    old.resolve(wallet(80))
    await read
    expect(s.view().balance).toBe(5)
  })

  it('drops a read answered while the change is still in flight, then reads again', async () => {
    const s = await boot(catalog(5, ['frame-tea'], null))
    const old = deferred<CatalogSnapshot>()
    const send = deferred<unknown>()
    api.catalog.mockReturnValueOnce(old.promise).mockResolvedValue(catalog(5, ['frame-tea'], 'frame-tea'))
    api.equipItem.mockReturnValueOnce(send.promise)
    const read = s.loadCatalog()
    await flush()
    const wear = s.wearFrame('frame-tea')
    await flush()
    old.resolve(catalog(999, [], null))
    await flush()
    expect(s.view().balance).toBe(5)
    send.resolve({ equipped: { frame: 'frame-tea' } })
    await Promise.all([read, wear])
    expect(s.view()).toMatchObject({ balance: 5, frame: 'frame-tea' })
  })

  it('keeps the later of two reads that answer out of order', async () => {
    const s = await boot(catalog(80))
    const first = deferred<CatalogSnapshot>()
    api.catalog.mockReturnValueOnce(first.promise).mockResolvedValueOnce(catalog(5, ['frame-tea'], 'frame-tea'))
    const a = s.loadCatalog()
    await flush()
    await s.loadCatalog()
    first.resolve(catalog(80))
    await a
    expect(s.view()).toMatchObject({ balance: 5, owned: ['frame-tea'], frame: 'frame-tea' })
  })
})

describe('identity', () => {
  it('clears the frame, ownership and balance as soon as the user changes', async () => {
    const s = await boot(catalog(80, ['frame-tea'], 'frame-tea'))
    signIn(null)
    expect(s.view()).toEqual({ balance: null, owned: [], frame: null, status: 'loading' })
    signIn('user-b')
    api.catalog.mockResolvedValueOnce(catalog(0))
    await s.loadCatalog()
    expect(s.view()).toEqual({ balance: 0, owned: [], frame: null, status: 'ready' })
  })

  it('keeps the cache for the same user (token refresh, linking Google)', async () => {
    const s = await boot(catalog(80, ['frame-tea'], 'frame-tea'))
    signIn('user-a')
    expect(s.view()).toMatchObject({ balance: 80, frame: 'frame-tea' })
  })

  it('never shows one account the late answers of another', async () => {
    const s = await boot(catalog(80, ['frame-tea'], null))
    const read = deferred<CatalogSnapshot>()
    api.catalog.mockReturnValueOnce(read.promise)
    const reading = s.loadCatalog()
    await flush()
    signIn('user-b')
    read.resolve(catalog(80, ['frame-tea'], 'frame-tea'))
    expect(await reading).toBe(false)
    expect(s.view()).toMatchObject({ balance: null, frame: null, owned: [] })

    signIn('user-a')
    api.catalog.mockResolvedValue(catalog(80, ['frame-tea'], null))
    await s.loadCatalog()
    const send = deferred<unknown>()
    api.equipItem.mockReturnValueOnce(send.promise)
    const wearing = s.wearFrame('frame-tea')
    await flush()
    signIn('user-b')
    send.resolve({ equipped: { frame: 'frame-tea' } })
    expect(await wearing).toBe(false)
    expect(s.view().frame).toBeNull()
  })

  it('does not send a purchase tapped by a user who is no longer signed in', async () => {
    const s = await boot(catalog(80))
    auth.session = { user: { id: 'user-b' } } // replaced in another tab, event not delivered yet
    api.catalog.mockResolvedValue(catalog(0))
    expect(await s.buyFrame('frame-tea')).toBe(false)
    expect(api.purchaseItem).not.toHaveBeenCalled()
  })
})
