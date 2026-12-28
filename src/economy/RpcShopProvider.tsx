import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { errorMessage } from '@/lib/errors'
import { buyItem, loadCatalog, retryCatalog, useCatalog, wearFrame, wearTitle, wearEntrance, wearCelebration } from './catalogStore'
import type { FrameId } from './frames'
import { loadStickers } from './stickerStore'
import { useBalance, useOwner } from './ownerSync'
import { ShopContext, type Notice, type SheetMode, type Store, type View } from './ui/shopStore'

const KEEP = 'fakka-selected'

/** Real shop screen state. Balance, ownership and the equipped frame come from catalogStore, which mirrors the server. */
export function RpcShopProvider({ start = 'shop', children }: { start?: View; children: ReactNode }) {
  const owner = useOwner()
  const { items, frame, title, entrance, celebration, status, unlimited } = useCatalog()
  const balance = useBalance()
  const [view, setView] = useState<View>(start)
  const [selected, setSelected] = useState<FrameId | null>(null)
  const [sheet, setSheet] = useState<SheetMode>('item')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const busy = useRef(false)
  // Another account signed in while the shop was open: nothing on screen belongs to them.
  const [shownTo, setShownTo] = useState(owner)
  if (owner !== shownTo) {
    setShownTo(owner)
    if (shownTo) { setSelected(null); setSheet('item'); setError(null); setNotice(null) }
  }

  useEffect(() => {
    if (owner === null) return
    // Initial read, and again after the tab returns (balance may have changed from a match).
    void loadCatalog()
    const onVisible = () => { if (!document.hidden) void loadCatalog() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [owner])

  useEffect(() => {
    // Reopen the item the player was looking at before they went to earn more Fakka.
    let id: string | null = null
    try { id = sessionStorage.getItem(KEEP); sessionStorage.removeItem(KEEP) } catch { /* optional */ }
    if (id) setSelected(id)
  }, [])

  const shop = useMemo(() => ({
    balance: unlimited ? Infinity : (balance ?? 0),
    owned: items.filter(i => i.owned).map(i => i.sku),
    equipped: frame,
    title, entrance, celebration,
  }), [balance, items, frame, title, entrance, celebration, unlimited])

  const run = async (work: () => Promise<boolean>, done: Notice) => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(null)
    try {
      if (await work()) setNotice(done)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setPending(false)
      busy.current = false
    }
  }

  const store: Store = {
    shop, view, setView, selected, sheet, setSheet, pending, error, notice,
    open: id => { setSelected(id); setSheet('item'); setError(null); setNotice(null) },
    close: () => { if (busy.current) return; setSelected(null); setError(null); setNotice(null); void loadCatalog() },
    clearError: () => setError(null),
    buy: id => run(async () => {
      const done = await buyItem(id)
      // A bought sticker joins the player's drawer; read it back so the sheets can offer it at once.
      if (done && id.startsWith('reaction-')) await loadStickers()
      return done
    }, { kind: 'bought', id }),
    equipFrame: id => run(() => wearFrame(id), { kind: 'equipped', id }),
    removeFrame: () => run(() => wearFrame(null), { kind: 'removed', id: null }),
    setEntrance: id => run(() => wearEntrance(id), { kind: id ? 'equipped' : 'removed', id }),
    setCelebration: id => run(() => wearCelebration(id), { kind: id ? 'equipped' : 'removed', id }),
    equipTitle: id => run(() => wearTitle(id), { kind: 'equipped', id }),
    removeTitle: () => run(() => wearTitle(null), { kind: 'removed', id: null }),
    earn: () => {}, setBalance: () => {}, failNext: false, setFailNext: () => {}, reset: () => {},
    items: items.map(i => i.sku),
    priceOf: id => items.find(i => i.sku === id)?.price ?? 0,
    nameOf: id => items.find(i => i.sku === id)?.name ?? '',
    status, reload: retryCatalog,
    fixtures: false,
    keepSelection: () => { try { if (selected) sessionStorage.setItem(KEEP, selected) } catch { /* optional */ } },
  }
  return <ShopContext.Provider value={store}>{children}</ShopContext.Provider>
}
