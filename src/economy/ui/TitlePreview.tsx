import { useContext } from 'react'
import { TitleTag } from '@/components/TitleTag'
import type { WornTitle } from '@/economy/titles'
import { FramedAvatar, ShopAvatarContext } from './FrameTile'
import { useShop } from './shopStore'

/** The player's own row in the room, wearing this title, so they see what their friends will see. */
export function TitlePreview({ title }: { title: WornTitle }) {
  const who = useContext(ShopAvatarContext)
  const { shop } = useShop()
  return (
    <figure className="w-full">
      <figcaption className="mb-2 text-sm font-semibold text-ink-soft">صحابك هيشوفوك كده</figcaption>
      <div className="flex min-h-16 items-center gap-3 rounded-2xl px-3 text-start ring-2 ring-line">
        <span className="grid w-14 shrink-0 place-items-center"><FramedAvatar frameId={shop.equipped} size="md" /></span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{who.name}</span>
        <TitleTag title={title} className="max-w-1/2 shrink-0" />
      </div>
    </figure>
  )
}
