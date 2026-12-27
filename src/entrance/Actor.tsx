import { AvatarFrame } from '@/components/AvatarFrame'
import { avatarUrl } from '@/lib/identity'
import type { ReactNode } from 'react'
import type { Entrant } from './types'

/** The player's real avatar in the frame they wear, at 120 units, with room to dress it on top. */
export function Actor({ player, children }: { player: Entrant; children?: ReactNode }) {
  const src = avatarUrl(player.avatar)
  return (
    <div className="actor-look" data-k="look">
      <AvatarFrame frameId={player.frame}>
        {src ? <img src={src} width="120" height="120" alt="" /> : <span className="ride-emoji">{player.avatar}</span>}
      </AvatarFrame>
      <svg viewBox="0 0 120 120" className="actor-over">{children}</svg>
    </div>
  )
}
