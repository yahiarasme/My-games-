import { useRef } from 'react'
import { AvatarFrame } from '@/components/AvatarFrame'
import { TitleTag } from '@/components/TitleTag'
import { avatarUrl } from '@/lib/identity'
import type { EntranceProps } from '../types'
import { useRun } from '../useRun'
import { tuktuk } from '.'
import { animateRide } from './animate'
import stage from './stage.svg?raw'
import '../base.css'
import './ride.css'

const SHOW = {
  clip: tuktuk.sound,
  duration: tuktuk.duration,
  still: 2.93,
  step: 30,
  away: { y: 644, from: 4100, to: 4500 },
  animate: animateRide,
}

export default function Ride(props: EntranceProps) {
  const { player, preview = false } = props
  const ref = useRef<HTMLDivElement>(null)
  useRun(ref, props, SHOW)

  const src = avatarUrl(player.avatar)
  return (
    <div className={'ride ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div id="shade" />
      <div className="ride-canvas">
        {/* Static, bundled artwork only. Player strings are rendered separately by React. */}
        <div dangerouslySetInnerHTML={{ __html: stage }} />
        <div id="msg">
          <span id="word1" dir="auto">
            {player.display_name}
          </span>{' '}
          <b id="word2">وصل!</b>
        </div>
        <div id="actor">
          <AvatarFrame frameId={player.frame}>
            {src ? (
              <img src={src} width="120" height="120" alt="" />
            ) : (
              <span className="ride-emoji">{player.avatar}</span>
            )}
          </AvatarFrame>
          <svg viewBox="0 0 120 120" className="absolute inset-0">
            <g id="spec">
              <path
                d="M12 52L109 48L107 54L102 55Q99 76 82 76Q66 76 62 57L56 58Q51 78 33 77Q19 76 17 58L12 57Z"
                fill="#11172f"
                stroke="#101730"
                strokeWidth="2"
              />
              <path
                d="M23 57l-1 1 4 11 12-13zM44 56L30 71l5 1 15-16zM70 54l-2 2 6 11 11-13zM91 54L78 69l5 1 14-16z"
                fill="#4667ad"
              />
              <path id="shine" d="M92 27L96 46L115 50L96 54L92 73L88 54L69 50L88 46Z" fill="white" />
            </g>
          </svg>
        </div>
        {player.title && (
          <div className="ride-title">
            <TitleTag title={player.title} />
          </div>
        )}
      </div>
    </div>
  )
}
