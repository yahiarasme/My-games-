import { createContext, useContext } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { AvatarFrame } from '@/components/AvatarFrame'
import type { FrameId } from '@/economy/frames'
import { cn } from '@/lib/cn'
import { Coin } from './Coin'
import { digits } from './digits'

/** The fixture player. Shared by every screen so frames always wrap the same real avatar component. */
export const FIXTURE = { avatar: 'falafel', seed: 'demo', name: 'يحيى' }
/** Whose avatar the frames wrap. The real shop provides the signed-in player; previews keep the fixture. */
export const ShopAvatarContext = createContext(FIXTURE)

export function FramedAvatar({ frameId, size = 'lg' }: { frameId: FrameId | null; size?: 'row' | 'md' | 'lg' | 'xl' | '2xl' }) {
  const who = useContext(ShopAvatarContext)
  return (
    <AvatarFrame frameId={frameId}>
      <PlayerAvatar avatar={who.avatar} seed={who.seed} size={size} />
    </AvatarFrame>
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
