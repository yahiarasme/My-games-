import { REACTIONS, type ReactionItem } from '../src/economy/reactions'

/** Preview stand-in for the catalog-backed hook: the first sticker is owned, the others are still locked. */
export function usePremiumReactions(): { owned: ReactionItem[]; locked: ReactionItem[] } {
  return { owned: REACTIONS.slice(3, 4), locked: REACTIONS.slice(0, 3).concat(REACTIONS.slice(4)) }
}
