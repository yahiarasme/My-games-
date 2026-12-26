import { useSyncExternalStore, type ReactNode } from 'react'
import { FRAME_SCALE, getFrame, type FrameId } from '@/economy/frames'
import { cn } from '@/lib/cn'
import { FrameDetails } from './FrameDetails'
import './avatarFrame.css'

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
  return (
    <span className={cn('avatar-frame', className)} style={{ '--frame-scale': FRAME_SCALE } as React.CSSProperties}>
      {children}
      {frame && art?.type === 'image' && (
        <span className="avatar-frame__layer" aria-hidden="true" data-frame={frame.id}>
          <picture>
            {art.still && <source media="(prefers-reduced-motion: reduce)" srcSet={art.still} />}
            <img src={art.src} alt="" draggable={false} decoding="async" />
          </picture>
          {active && frame.kind === 'moving' && <>
            <span className="frame-polish" style={{ maskImage: `url(${art.src})` }} />
            <FrameDetails id={frame.id} />
          </>}
        </span>
      )}
    </span>
  )
}
