import { useEffect, useSyncExternalStore } from 'react'
import { api } from '@/lib/api'
import { toApiError } from '@/lib/errors'
import type { ReactionKind } from '@/lib/types'
import { FAKKA_ON } from './fakka'
import { getOwner, onOwnerChange, ownerRead, ownerWrite, useOwner } from './ownerSync'
import { replaceRequest, type AvailableSticker, type EquippedSticker, type OwnedSticker, type StickerSlot, type StickerSnapshot } from './stickers'

/** Mirror of the player's sticker equipment (server: get_stickers / replace_sticker). Same ordering rules as catalogStore. */
export interface StickerState {
  status: 'loading' | 'ready' | 'error' | 'disabled'
  equipped: EquippedSticker[]
  owned: OwnedSticker[]
  available: AvailableSticker[]
  /** The last successful replacement, so the screen can celebrate it once. */
  changed: { kind: ReactionKind; slot: StickerSlot; at: number } | null
}
const EMPTY: StickerState = { status: 'loading', equipped: [], owned: [], available: [], changed: null }
let state = EMPTY
let appliedAt = 0
const listeners = new Set<() => void>()
const set = (patch: Partial<StickerState>) => { state = { ...state, ...patch }; listeners.forEach(l => l()) }
onOwnerChange(() => { appliedAt = 0; set(EMPTY) })

export const getStickers = () => state
export const useStickerState = () =>
  useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, getStickers)

const fromSnapshot = (s: StickerSnapshot): Partial<StickerState> => ({ status: 'ready', equipped: s.equipped, owned: s.owned, available: s.available })

export async function loadStickers(): Promise<boolean> {
  try {
    const r = await ownerRead(api.stickers)
    if (!r) return false
    if (r.at > appliedAt) { appliedAt = r.at; set(fromSnapshot(r.value)) }
    return true
  } catch (e) {
    if (toApiError(e).code === 'shop_disabled') set({ status: 'disabled' })
    else if (state.status !== 'ready') set({ status: 'error' })
    return false
  }
}

let reading: Promise<boolean> | null = null
const read = () => (reading ??= loadStickers().finally(() => { reading = null }))

/** The player's stickers, read once per account and kept fresh by every purchase and replacement. */
export function useStickers() {
  const owner = useOwner()
  const s = useStickerState()
  useEffect(() => {
    if (FAKKA_ON && owner !== null && (s.status === 'loading' || s.status === 'error')) void read()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one read per player, not one per status change
  }, [owner])
  return s
}

export { equippedKinds } from './stickers'

const uncertain = (e: unknown) => ['network', 'unknown'].includes(toApiError(e).code)

/** Puts `kind` into `slot`. The request carries the sticker the player saw there, so a stale screen never overwrites a newer choice. */
export async function replaceSticker(slot: StickerSlot, kind: ReactionKind): Promise<boolean> {
  if (state.status !== 'ready') throw toApiError(new Error('unknown'))
  const request = replaceRequest({ slots: 3, equipped: state.equipped as StickerSnapshot['equipped'], owned: state.owned, available: state.available }, slot, kind)
  const wearer = getOwner()
  try {
    const r = await ownerWrite(() => api.replaceSticker(request), ({ value, at }) => {
      appliedAt = at
      set({
        equipped: value.equipped,
        owned: state.owned.map(o => ({ ...o, equipped_slot: value.equipped.find(e => e.kind === o.kind)?.slot ?? null })),
        changed: value.changed ? { kind, slot, at: Date.now() } : state.changed,
      })
    })
    void loadStickers()
    return r !== null
  } catch (e) {
    if (!uncertain(e)) void loadStickers()
    else if ((await loadStickers()) && state.equipped.find(q => q.slot === slot)?.kind === kind) return true
    else if (wearer !== getOwner()) return false
    throw e
  }
}

/**
 * Sends (or with null removes) a reaction. The server only takes the worn three, so a refusal means this screen's
 * stickers are old: read them again before the player sees the error, and the next pick is right.
 */
export async function sendReaction(round: string, target: string, kind: ReactionKind | null): Promise<void> {
  try {
    await api.reactToAnswer(round, target, kind)
  } catch (e) {
    if (['sticker_not_equipped', 'not_owned'].includes(toApiError(e).code)) await loadStickers()
    throw e
  }
}
