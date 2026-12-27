import { CrewSticker, crewLabels, type CrewKind } from './CoffeeCrewStickers'
import { PremiumSticker, premiumLabels, type PremiumKind } from './PremiumStickers'

/** Every premium sticker of شِلّة القهوة behind one component, so the shop and the picker treat them alike. */
export type CollectionKind = PremiumKind | CrewKind
export const collectionLabels: Record<CollectionKind, string> = { ...premiumLabels, ...crewLabels }

export function CollectionSticker({ kind }: { kind: CollectionKind }) {
  return kind === 'cat' || kind === 'frog' || kind === 'rooster' ? <CrewSticker kind={kind} /> : <PremiumSticker kind={kind} />
}
