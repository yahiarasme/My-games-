import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { errorMessage, toApiError } from '@/lib/errors'
import { uuid } from '@/lib/uuid'
import type { CatalogSnapshot } from './types'
import { setMyFrame } from './useMyFrame'
import type { FrameId } from './frames'
import { ShopContext, type Notice, type SheetMode, type Store, type View } from './ui/shopStore'

const KEEP = 'fakka-selected'

/** Real shop state: the server owns balance, ownership and equipped frame; this only mirrors it. */
export function RpcShopProvider({ start = 'shop', children }: { start?: View; children: ReactNode }) {
  const [snap, setSnap] = useState<CatalogSnapshot | null>(null)
  const [status, setStatus] = useState<Store['status']>('loading')
  const [view, setView] = useState<View>(start)
  const [selected, setSelected] = useState<FrameId | null>(null)
  const [sheet, setSheet] = useState<SheetMode>('item')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const busy = useRef(false)
  // One request id per quote (sku + version), reused on retry so an uncertain outcome never double-charges.
  const requests = useRef(new Map<string, string>())

  const load = useCallback(async (): Promise<CatalogSnapshot | null> => {
    try {
      const next = await api.catalog()
      setSnap(next)
      setMyFrame(next.equipped.frame)
      setStatus('ready')
      return next
    } catch (e) {
      setStatus(prev => (toApiError(e).code === 'shop_disabled' ? 'disabled' : prev === 'ready' ? prev : 'error'))
      return null
    }
  }, [])

  useEffect(() => {
    // Initial fetch and reconcile after the tab returns (balance may have changed from a match).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
    const onVisible = () => { if (!document.hidden && !busy.current) void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  useEffect(() => {
    // Reopen the item the player was looking at before they went to earn more Fakka.
    let id: string | null = null
    try { id = sessionStorage.getItem(KEEP); sessionStorage.removeItem(KEEP) } catch { /* optional */ }
    if (id) setSelected(id)
  }, [])

  const items = snap?.items ?? []
  const shop = useMemo(() => ({
    balance: snap?.balance ?? 0,
    owned: items.filter(i => i.owned).map(i => i.sku),
    equipped: snap?.equipped.frame ?? null,
  }), [snap, items])
  const quote = (id: FrameId) => items.find(i => i.sku === id)

  const run = async (work: () => Promise<Notice>) => {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(null)
    try {
      setNotice(await work())
    } catch (e) {
      const code = toApiError(e).code
      if (code === 'price_changed' || code === 'already_owned' || code === 'insufficient_balance' || code === 'item_unavailable') void load()
      setError(errorMessage(e))
    } finally {
      setPending(false)
      busy.current = false
    }
  }

  const store: Store = {
    shop, view, setView, selected, sheet, setSheet, pending, error, notice,
    open: id => { setSelected(id); setSheet('item'); setError(null); setNotice(null) },
    close: () => { if (busy.current) return; setSelected(null); setError(null); setNotice(null); void load() },
    clearError: () => setError(null),
    buy: id => run(async () => {
      const q = quote(id)
      if (!q) throw toApiError(new Error('item_unavailable'))
      const slot = `${q.sku}:${q.version}`
      const requestId = requests.current.get(slot) ?? uuid()
      requests.current.set(slot, requestId)
      try {
        await api.purchaseItem(q.sku, q.version, requestId)
      } catch (e) {
        // Uncertain outcome (timeout, lost response): the purchase may have committed. Ask the server.
        if (toApiError(e).code === 'network' || toApiError(e).code === 'unknown') {
          const fresh = await load()
          if (fresh?.items.some(i => i.sku === id && i.owned)) { requests.current.delete(slot); return { kind: 'bought', id } }
        } else requests.current.delete(slot)
        throw e
      }
      requests.current.delete(slot)
      await load()
      return { kind: 'bought', id }
    }),
    equipFrame: id => run(async () => { await api.equipItem('frame', id); await load(); return { kind: 'equipped', id } }),
    removeFrame: () => run(async () => { await api.equipItem('frame', null); await load(); return { kind: 'removed', id: null } }),
    earn: () => {}, setBalance: () => {}, failNext: false, setFailNext: () => {}, reset: () => {},
    items: items.map(i => i.sku),
    priceOf: id => quote(id)?.price ?? 0,
    status, reload: () => { setStatus('loading'); void load() },
    fixtures: false, ads: false,
    keepSelection: () => { try { if (selected) sessionStorage.setItem(KEEP, selected) } catch { /* optional */ } },
  }
  return <ShopContext.Provider value={store}>{children}</ShopContext.Provider>
}
