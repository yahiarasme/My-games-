/**
 * Premium reaction stickers (collection شِلّة القهوة), bought once in الكشك.
 * The server owns names and prices (catalog_items, migration 060) and checks ownership on every send.
 * The artwork ships here, by kind. A reaction is owned, never equipped: an owner can use it on any answer.
 */
import type { PremiumReactionKind } from '@/lib/types'

export interface ReactionItem { sku: string; kind: PremiumReactionKind; name: string; price: number }

export const REACTIONS: readonly ReactionItem[] = [
  { sku: 'reaction-chicken', kind: 'chicken', name: 'يا نهار أبيض', price: 100 },
  { sku: 'reaction-donkey', kind: 'donkey', name: 'أستاذ ورئيس قسم', price: 100 },
  { sku: 'reaction-croc', kind: 'croc', name: 'مش قادر', price: 100 },
  { sku: 'reaction-cat', kind: 'cat', name: 'قفشتك', price: 100 },
  { sku: 'reaction-frog', kind: 'frog', name: 'إنت بتقول إيه؟', price: 100 },
  { sku: 'reaction-rooster', kind: 'rooster', name: 'اتعلم يا ابني', price: 100 },
]

const BY_SKU = new Map(REACTIONS.map(r => [r.sku, r]))
export const getReaction = (sku: string | null | undefined) => (sku ? BY_SKU.get(sku) : undefined)
/** SKUs are final: every premium reaction starts with `reaction-`. */
export const isReactionId = (id: string | null | undefined) => !!id && id.startsWith('reaction-')
export const isPremiumKind = (kind: string): kind is PremiumReactionKind => REACTIONS.some(r => r.kind === kind)
