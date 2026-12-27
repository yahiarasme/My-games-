import { useEffect } from 'react'
import { loadCatalog, useCatalog } from './catalogStore'
import { useOwner } from './ownerSync'
import { FAKKA_ON } from './fakka'
import { REACTIONS, getReaction, type ReactionItem } from './reactions'

let reading: Promise<boolean> | null = null
const read = () => (reading ??= loadCatalog().finally(() => { reading = null }))

/**
 * The premium stickers a player sees in the reaction picker: the ones they own, and the ones still locked.
 * Empty while the shop is off, still loading or unreachable, so the picker then shows only the free three.
 */
export function usePremiumReactions(): { owned: ReactionItem[]; locked: ReactionItem[] } {
  const owner = useOwner()
  const { items, status } = useCatalog()
  useEffect(() => {
    if (FAKKA_ON && owner !== null && (status === 'loading' || status === 'error')) void read()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one read per player, not one per status change
  }, [owner])
  if (!FAKKA_ON || status !== 'ready') return { owned: [], locked: [] }
  const offered = REACTIONS.filter(r => items.some(i => i.sku === r.sku))
  const owns = (r: ReactionItem) => !!getReaction(r.sku) && items.some(i => i.sku === r.sku && i.owned)
  return { owned: offered.filter(owns), locked: offered.filter(r => !owns(r)) }
}
