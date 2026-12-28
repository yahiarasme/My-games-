import { getFrame, type FrameId } from './frames'
import { getReaction } from './reactions'
import { getTitle } from './titles'

const priceOfSku = (id: string) => getFrame(id)?.price ?? getTitle(id)?.price ?? getReaction(id)?.price

/** Pure shop rules used by the fixture prototype. The server stays authoritative in production. */
export interface ShopState {
  balance: number
  owned: readonly FrameId[]
  /** null means the free default avatar with no frame. */
  equipped: FrameId | null
  /** Worn title SKU, null when none. */
  entrance?: string | null
  celebration?: string | null
  title: string | null
}

export type ShopFailure = 'unknown_item' | 'already_owned' | 'insufficient_balance' | 'not_owned'

export type ShopResult = { ok: true; state: ShopState } | { ok: false; reason: ShopFailure; missing?: number }

export const missingFakka = (balance: number, price: number) => Math.max(0, price - balance)

export function purchase(state: ShopState, id: FrameId): ShopResult {
  const price = priceOfSku(id)
  if (price === undefined) return { ok: false, reason: 'unknown_item' }
  if (state.owned.includes(id)) return { ok: false, reason: 'already_owned' }
  const missing = missingFakka(state.balance, price)
  if (missing > 0 || state.balance < 0) return { ok: false, reason: 'insufficient_balance', missing }
  return { ok: true, state: { ...state, balance: state.balance - price, owned: [...state.owned, id] } }
}

/** Equipping switches directly from any other item of the same kind; one frame and one title are active. */
export function equip(state: ShopState, id: FrameId): ShopResult {
  if (priceOfSku(id) === undefined) return { ok: false, reason: 'unknown_item' }
  if (!state.owned.includes(id)) return { ok: false, reason: 'not_owned' }
  return { ok: true, state: getTitle(id) ? { ...state, title: id } : { ...state, equipped: id } }
}

/** Removing a frame never removes ownership, the item stays in مقتنياتي. */
export const unequip = (state: ShopState): ShopState => ({ ...state, equipped: null })
export const unequipTitle = (state: ShopState): ShopState => ({ ...state, title: null })

export const addFakka = (state: ShopState, amount: number): ShopState =>
  ({ ...state, balance: Math.max(0, state.balance + Math.max(0, amount)) })
