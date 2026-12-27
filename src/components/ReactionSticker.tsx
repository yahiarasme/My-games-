import { CamelBravo } from './CamelBravo'
import { OnionSticker } from './OnionSticker'
import { TeaSticker } from './TeaAndBean'
import { CollectionSticker, collectionLabels } from './stickers/CollectionSticker'
import { isPremiumKind } from '@/economy/reactions'
import type { ReactionKind } from '@/lib/types'

/** Names of every reaction sticker, free and premium, as players see them. */
export const reactionLabels: Record<ReactionKind, string> = {
  pro: 'حرام عليك', laugh: 'عفارم عليك', doubt: 'أحلى فتي', ...collectionLabels,
}

/** One reaction's artwork, whoever owns it: everybody in a room sees every sticker. */
export function ReactionSticker({ kind }: { kind: ReactionKind }) {
  if (isPremiumKind(kind)) return <CollectionSticker kind={kind} />
  if (kind === 'pro') return <OnionSticker />
  return kind === 'laugh' ? <TeaSticker /> : <CamelBravo />
}
