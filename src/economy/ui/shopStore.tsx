import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { FrameId } from '@/economy/frames'
import { FRAMES, getFrame } from '@/economy/frames'
import { REACTIONS, getReaction } from '@/economy/reactions'
import { TITLES, getTitle } from '@/economy/titles'
import { addFakka, equip, purchase, unequip, unequipTitle, type ShopFailure, type ShopState } from '@/economy/shopState'

/** Store contract shared by الكشك, the item sheet and مقتنياتي. The fixture provider below is local only; the real one is RpcShopProvider. */
export type View = 'shop' | 'inventory'
export type SheetMode = 'item' | 'earn'
export type Notice = { kind: 'bought' | 'equipped' | 'removed'; id: FrameId | null } | null

const DELAY_MS = 600

export const REQUEST_ERRORS: Record<ShopFailure | 'request_failed', string> = {
  unknown_item: 'ده مش موجود دلوقتي.',
  already_owned: 'ده بتاعك خلاص.',
  not_owned: 'لازم تشتريه الأول.',
  insufficient_balance: 'رصيدك مش كفاية.',
  request_failed: 'العملية متمّتش. رصيدك زي ما هو، جرّب تاني.',
}

export interface Store {
  shop: ShopState
  view: View
  setView: (v: View) => void
  selected: FrameId | null
  sheet: SheetMode
  setSheet: (m: SheetMode) => void
  open: (id: FrameId) => void
  close: () => void
  pending: boolean
  error: string | null
  clearError: () => void
  notice: Notice
  buy: (id: FrameId) => Promise<void>
  equipFrame: (id: FrameId) => Promise<void>
  removeFrame: () => Promise<void>
  setEntrance: (id: string | null) => Promise<void>
  setCelebration: (id: string | null) => Promise<void>
  equipTitle: (id: string) => Promise<void>
  removeTitle: () => Promise<void>
  earn: (n: number) => void
  failNext: boolean
  setFailNext: (v: boolean) => void
  setBalance: (n: number) => void
  reset: () => void
  /** Frame ids offered right now (the server decides in production). */
  items: readonly FrameId[]
  /** Server price for an item (fixture: catalog price). */
  priceOf: (id: FrameId) => number
  /** Display name for any item (the server's catalog name in production). */
  nameOf: (id: string) => string
  /** Loading state of the catalog snapshot. */
  status: 'loading' | 'ready' | 'error' | 'disabled'
  reload: () => void
  /** Preview-only controls (simulated earning, failure injection). Always false in production. */
  fixtures: boolean
  /** Remember the open item so coming back from earning reopens it. */
  keepSelection: () => void
}

export const ShopContext = createContext<Store | null>(null)
const Ctx = ShopContext
export const useShop = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useShop outside ShopProvider')
  return s
}

export function ShopProvider({ balance, start = 'shop', children }: { balance: number; start?: View; children: ReactNode }) {
  const initial = useMemo<ShopState>(() => ({ balance, owned: [], equipped: null, title: null }), [balance])
  const [shop, setShop] = useState(initial)
  const [view, setView] = useState<View>(start)
  const [selected, setSelected] = useState<FrameId | null>(null)
  const [sheet, setSheet] = useState<SheetMode>('item')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [failNext, setFailNext] = useState(false)
  // Ref guard so a fast double tap cannot start two requests before React re-renders.
  const busy = useRef(false)
  const liveRef = useRef(shop)
  const failRef = useRef(false)
  useEffect(() => { liveRef.current = shop; failRef.current = failNext })

  const run = async (apply: (s: ShopState) => ReturnType<typeof purchase>, done: Notice) => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(null)
    await new Promise(r => setTimeout(r, DELAY_MS))
    if (failRef.current) {
      failRef.current = false
      setFailNext(false)
      setError(REQUEST_ERRORS.request_failed)
    } else {
      const r = apply(liveRef.current)
      if (r.ok) { setShop(r.state); setNotice(done) } else setError(REQUEST_ERRORS[r.reason])
    }
    setPending(false)
    busy.current = false
  }

  const store: Store = {
    shop, view, setView, selected, sheet, setSheet, pending, error, notice, failNext, setFailNext,
    open: id => { setSelected(id); setSheet('item'); setError(null); setNotice(null) },
    close: () => { if (busy.current) return; setSelected(null); setError(null); setNotice(null) },
    clearError: () => setError(null),
    buy: id => run(s => purchase(s, id), { kind: 'bought', id }),
    equipFrame: id => run(s => equip(s, id), { kind: 'equipped', id }),
    removeFrame: () => run(s => ({ ok: true, state: unequip(s) }), { kind: 'removed', id: null }),
    setEntrance: id => run(s => id && !s.owned.includes(id) ? { ok:false, reason:'not_owned' } : { ok:true, state: { ...s, entrance:id } }, { kind: id ? 'equipped' : 'removed', id }),
    setCelebration: id => run(s => id && !s.owned.includes(id) ? { ok:false, reason:'not_owned' } : { ok:true, state: { ...s, celebration:id } }, { kind: id ? 'equipped' : 'removed', id }),
    equipTitle: id => run(s => equip(s, id), { kind: 'equipped', id }),
    removeTitle: () => run(s => ({ ok: true, state: unequipTitle(s) }), { kind: 'removed', id: null }),
    earn: n => setShop(s => addFakka(s, n)),
    setBalance: n => setShop(s => ({ ...s, balance: Math.max(0, n) })),
    items: [...FRAMES.map(f => f.id), ...TITLES.map(t => t.id), ...REACTIONS.map(r => r.sku)],
    priceOf: id => getFrame(id)?.price ?? getTitle(id)?.price ?? getReaction(id)?.price ?? 0,
    nameOf: id => getFrame(id)?.name ?? getTitle(id)?.name ?? getReaction(id)?.name ?? '', status: 'ready', reload: () => {}, fixtures: true, keepSelection: () => {},
    reset: () => { setShop(initial); setSelected(null); setError(null); setNotice(null); setPending(false); busy.current = false; setView('shop') },
  }
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
