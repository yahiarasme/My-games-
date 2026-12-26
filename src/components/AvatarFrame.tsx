import type { ReactNode } from 'react'
import { FRAME_SCALE, getFrame, type FrameId } from '@/economy/frames'
import { cn } from '@/lib/cn'
import './avatarFrame.css'

/**
 * Draws a catalog frame around any avatar. The frame is its own layer above the avatar
 * (never inside it), so avatar artwork and its animations are untouched.
 * `frameId` of null/unknown renders the plain avatar.
 */
export function AvatarFrame({ frameId, children, className }: {
  frameId: FrameId | null | undefined
  children: ReactNode
  className?: string
}) {
  const art = getFrame(frameId)?.art
  return (
    <span className={cn('avatar-frame', className)} style={{ '--frame-scale': FRAME_SCALE } as React.CSSProperties}>
      {children}
      {art && (
        <span className="avatar-frame__layer" aria-hidden="true" data-frame={frameId}>
          {art.type === 'css' ? (
            <span className={cn('avatar-frame__layer frame-ring', `frame-ring--${art.variant}`)} style={{ inset: 0 }} />
          ) : (
            <picture>
              {art.still && <source media="(prefers-reduced-motion: reduce)" srcSet={art.still} />}
              <img src={art.src} alt="" draggable={false} decoding="async" />
            </picture>
          )}
        </span>
      )}
    </span>
  )
}
