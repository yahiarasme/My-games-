/**
 * Sticker equipment contract (migration 062). Every player wears exactly THREE stickers in slots 1..3.
 * The server owns ownership and equipment; this file holds the typed shapes and the pure rules the UI can use to
 * disable impossible choices before calling `replace_sticker`. The server still validates every request.
 */
import type { PremiumReactionKind, ReactionKind } from '@/lib/types'

export const STICKER_SLOTS = [1, 2, 3] as const
export type StickerSlot = (typeof STICKER_SLOTS)[number]
export const FREE_STICKERS: readonly { slot: StickerSlot; kind: ReactionKind; name: string }[] = [
  { slot: 1, kind: 'pro', name: 'حرام عليك' },
  { slot: 2, kind: 'laugh', name: 'عفارم عليك' },
  { slot: 3, kind: 'doubt', name: 'أحلى فتي' },
]

/** One worn sticker. `sku` is null for the free three. */
export interface EquippedSticker { slot: StickerSlot; kind: ReactionKind; free: boolean; sku: string | null; name: string }
/** A sticker the player owns. `active` false = taken off sale; the owner keeps it. `equipped_slot` null = in the drawer. */
export interface OwnedSticker {
  kind: ReactionKind; sku: string | null; name: string; free: boolean; active: boolean; equipped_slot: StickerSlot | null
}
/** A premium sticker still for sale. Buy it with purchase_item(sku, version, requestId); an admin's quote has price 0 and a negative version. */
export interface AvailableSticker { kind: PremiumReactionKind; sku: string; name: string; tier: 'standard' | 'premium'; price: number; version: number }
export interface StickerSnapshot { slots: 3; equipped: [EquippedSticker, EquippedSticker, EquippedSticker]; owned: OwnedSticker[]; available: AvailableSticker[] }
export interface ReplaceStickerResult { equipped: StickerSnapshot['equipped']; changed: boolean }

/** Arguments of replace_sticker. `expected` is the kind the client last saw in that slot (stale-selection guard). */
export interface ReplaceStickerRequest { slot: StickerSlot; kind: ReactionKind; expected: ReactionKind }

/** Stable error codes of the sticker RPCs (Arabic text lives in src/lib/errors.ts). */
export type StickerErrorCode =
  | 'invalid_request' | 'invalid_slot' | 'not_owned' | 'duplicate_sticker' | 'equipment_changed' | 'shop_disabled' | 'not_authenticated'
  /** set_answer_reaction only: owned or free, but not one of the worn three. */
  | 'sticker_not_equipped'

/** Can `kind` go into `slot` right now? Mirrors the server: owned, and not already worn in another slot. */
export function canEquip(s: StickerSnapshot, slot: StickerSlot, kind: ReactionKind): { ok: true } | { ok: false; reason: 'not_owned' | 'duplicate_sticker' } {
  if (!s.owned.some(o => o.kind === kind)) return { ok: false, reason: 'not_owned' }
  const at = s.equipped.find(e => e.kind === kind)
  if (at && at.slot !== slot) return { ok: false, reason: 'duplicate_sticker' }
  return { ok: true }
}

/** The request to send for a choice, built from the snapshot the player is looking at. */
export function replaceRequest(s: StickerSnapshot, slot: StickerSlot, kind: ReactionKind): ReplaceStickerRequest {
  return { slot, kind, expected: s.equipped.find(e => e.slot === slot)!.kind }
}

/** The three kinds the player wears, in slot order. Before the server answers (or with the shop off) it is the free three. */
export function equippedKinds(s: { status: string; equipped: readonly { kind: ReactionKind }[] }): ReactionKind[] {
  return s.status === 'ready' && s.equipped.length === 3 ? s.equipped.map(e => e.kind) : FREE_STICKERS.map(f => f.kind)
}
