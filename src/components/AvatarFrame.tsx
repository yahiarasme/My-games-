import { useSyncExternalStore, type ReactNode } from 'react'
import { FRAME_SCALE, getFrame, type FrameId } from '@/economy/frames'
import { cn } from '@/lib/cn'
import { FrameMotion, isLightDevice, useFrameSheet, useInView, useReducedMotion } from './FrameMotion'
import './avatarFrame.css'
import './frameMotion.css'

function subscribe(listener: () => void) {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}
const visible = () => !document.hidden

export function AvatarFrame({ frameId, children, className }: {
  frameId: FrameId | null | undefined
  children: ReactNode
  className?: string
}) {
  const frame = getFrame(frameId)
  const active = useSyncExternalStore(subscribe, visible, () => false)
  const art = frame?.art
  const reduced = useReducedMotion()
  const [watch, inView] = useInView()
  const moving = active && !reduced && !isLightDevice() && frame?.kind === 'moving'
  // The sheet is fetched when the frame first comes on screen. Once loaded it stays, but the scene pauses off screen.
  const sheet = useFrameSheet(frame?.id, art?.src, moving && inView)
  return (
    <span ref={watch} className={cn('avatar-frame', className)} style={{ '--frame-scale': FRAME_SCALE } as React.CSSProperties}>
      {children}
      {frame && art?.type === 'image' && (
        <span className={cn('avatar-frame__layer', sheet && 'is-moving', !inView && 'is-offscreen')} aria-hidden="true" data-frame={frame.id}>
          <picture>
            {art.still && <source media="(prefers-reduced-motion: reduce)" srcSet={art.still} />}
            <img src={art.src} alt="" draggable={false} decoding="async" />
          </picture>
          {sheet && <FrameMotion id={frame.id} sheet={sheet} />}
          {moving && inView && frame.price >= 200 && <span className="frame-polish" style={{ maskImage: `url(${art.src})` }} />}
        </span>
      )}
    </span>
  )
}
