import { useSyncExternalStore } from 'react'
import { api } from '@/lib/api'
import { ApiError, toApiError } from '@/lib/errors'
import { uuid } from '@/lib/uuid'
import type { FrameId } from './frames'
import { confirmBalance, getOwner, onOwnerChange, ownerRead, ownerWrite } from './ownerSync'
import type { CatalogItem } from './types'

/** One mirror of the signed-in player's catalog, shared by the shop and every place that shows their frame. */
export interface CatalogState {
  unlimited: boolean
  items: CatalogItem[]
  /** Equipped frame (null = free default avatar). */
  frame: FrameId | null
  /** Equipped title SKU. */
  entrance: string | null
  celebration: string | null
  title: string | null
  status: 'loading' | 'ready' | 'error' | 'disabled'
}
const EMPTY: CatalogState = { unlimited: false, items: [], frame: null, title: null, entrance: null, celebration: null, status: 'loading' }
let state = EMPTY
let appliedAt = 0
/** One request id per quote (sku + version), reused on retry so an uncertain outcome never charges twice. */
const requests = new Map<string, string>()

const listeners = new Set<() => void>()
const set = (patch: Partial<CatalogState>) => { state = { ...state, ...patch }; listeners.forEach(l => l()) }
onOwnerChange(() => { requests.clear(); appliedAt = 0; set(EMPTY) })

export const getCatalog = () => state
export const useCatalog = () =>
  useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, getCatalog)

/** Re-reads the catalog. True when `state` now reflects this answer or a newer one. */
export async function loadCatalog(): Promise<boolean> {
  try {
    const r = await ownerRead(api.catalog)
    if (!r) return false
    if (r.at > appliedAt) {
      appliedAt = r.at
      confirmBalance(r.value.balance, r.at)
      set({ unlimited: r.value.unlimited === true, items: r.value.items, frame: r.value.equipped.frame, title: r.value.equipped.title ?? null, entrance: r.value.equipped.entrance ?? null, celebration: r.value.equipped.celebration ?? null, status: 'ready' })
    }
    return true
  } catch (e) {
    if (toApiError(e).code === 'shop_disabled') set({ status: 'disabled' })
    else if (state.status !== 'ready') set({ status: 'error' })
    return false
  }
}

export function retryCatalog() {
  set({ status: 'loading' })
  void loadCatalog()
}

const own = (sku: string) => state.items.map(i => (i.sku === sku ? { ...i, owned: true } : i))
/** The request may have reached the server even though no answer came back. */
const uncertain = (e: unknown) => ['network', 'unknown'].includes(toApiError(e).code)

/** Resolves once the server confirmed the outcome. False means the signed-in user changed meanwhile. */
export async function buyItem(sku: FrameId): Promise<boolean> {
  const quote = state.items.find(i => i.sku === sku)
  if (!quote) throw new ApiError('item_unavailable')
  const slot = `${quote.sku}:${quote.version}`
  const requestId = requests.get(slot) ?? uuid()
  requests.set(slot, requestId)
  const buyer = getOwner()
  try {
    const r = await ownerWrite(() => api.purchaseItem(quote.sku, quote.version, requestId), ({ value, at }) => {
      requests.delete(slot)
      appliedAt = at
      // `balance` is the wallet now. The receipt's balance_after is older when this is a replay.
      confirmBalance(value.balance, at)
      set({ items: own(value.sku) })
    })
    void loadCatalog()
    return r !== null
  } catch (e) {
    if (uncertain(e)) {
      // Keep the request id: retrying returns the original receipt if the purchase did commit.
      if ((await loadCatalog()) && state.items.some(i => i.sku === sku && i.owned)) {
        requests.delete(slot)
        return true
      }
      if (buyer !== getOwner()) return false
    } else {
      requests.delete(slot)
      if (toApiError(e).code === 'already_owned') set({ items: own(sku) })
      void loadCatalog()
    }
    throw e
  }
}

export const buyFrame = buyItem

/** Equips an owned item in its slot, or removes the current one with null. Slots are independent. */
async function wear(slot: 'frame' | 'title' | 'entrance' | 'celebration', sku: string | null): Promise<boolean> {
  const wearer = getOwner()
  try {
    const r = await ownerWrite(() => api.equipItem(slot, sku), ({ value, at }) => {
      const { frame, title = null, entrance = null, celebration = null } = value.equipped
      appliedAt = at
      set({ frame, title, entrance, celebration, items: state.items.map(i => ({ ...i, equipped: i.sku === (i.slot === 'celebration' ? celebration : i.slot === 'entrance' ? entrance : i.slot === 'title' ? title : frame) })) })
    })
    void loadCatalog()
    return r !== null
  } catch (e) {
    if (!uncertain(e)) void loadCatalog()
    else if ((await loadCatalog()) && state[slot] === sku) return true
    else if (wearer !== getOwner()) return false
    throw e
  }
}

/** Equips an owned frame, or removes the current one with null. */
export const wearFrame = (sku: FrameId | null) => wear('frame', sku)
/** Independent of frame and title. */
export const wearEntrance = (sku: string | null) => wear('entrance', sku)
/** Independent of every other slot. */
export const wearCelebration = (sku: string | null) => wear('celebration', sku)
/** Equips an owned title, or removes the current one with null. */
export const wearTitle = (sku: string | null) => wear('title', sku)
