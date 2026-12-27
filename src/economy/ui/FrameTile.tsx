import { createContext, useContext } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { AvatarFrame } from '@/components/AvatarFrame'
import { TitleTag } from '@/components/TitleTag'
import type { FrameId } from '@/economy/frames'
import { cn } from '@/lib/cn'
import { Coin } from './Coin'
import { digits } from './digits'

/** The fixture player. Shared by every screen so frames always wrap the same real avatar component. */
export const FIXTURE = { avatar: 'falafel', seed: 'demo' }
/** Whose avatar the frames wrap. The real shop provides the signed-in player; previews keep the fixture. */
export const ShopAvatarContext = createContext(FIXTURE)

export function FramedAvatar({ frameId, size = 'lg' }: { frameId: FrameId | null; size?: 'md' | 'lg' | 'xl' }) {
  const who = useContext(ShopAvatarContext)
  return (
    <AvatarFrame frameId={frameId}>
      <PlayerAvatar avatar={who.avatar} seed={who.seed} size={size} />
    </AvatarFrame>
  )
}

/** The player's avatar with the worn frame and a title on a name plate, as others will see them. */
export { TitleTag }

export function TitledAvatar({ frameId, title, size = 'lg' }: { frameId: FrameId | null; title: string; size?: 'md' | 'lg' | 'xl' }) {
  return (
    <span className="flex flex-col items-center gap-1.5">
      <span className="m-2"><FramedAvatar frameId={frameId} size={size} /></span>
      <TitleTag className="text-sm">{title}</TitleTag>
    </span>
  )
}

export function Price({ price, className }: { price: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 font-bold', className)}>
      <Coin size={18} />
      <bdi dir="ltr">{digits(price)}</bdi>
    </span>
  )
}
