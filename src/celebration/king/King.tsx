import { useLayoutEffect, useMemo, useRef } from 'react'
import { AvatarFrame } from '@/components/AvatarFrame'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '@/entrance/Actor'
import { FitText } from '@/entrance/FitText'
import { useRun } from '@/entrance/useRun'
import type { CelebrationProps } from '../types'
import { king } from '.'
import { Coin, COINS, Crown, Door, Foil, Hall, KingBody, Lion, SPARKLES, Throne } from './props'
import { animateKing } from './timeline'
import '@/entrance/base.css'
import './scene.css'

const RAYS = 14

export default function King(props: CelebrationProps) {
  const { player, preview = false, reveal } = props
  const ref = useRef<HTMLDivElement>(null)
  const revealRef = useRef(reveal)
  useLayoutEffect(() => {
    revealRef.current = reveal
  })
  const show = useMemo(
    () => ({
      clip: king.sounds[0]!,
      duration: king.duration,
      still: king.still,
      step: 12,
      away: { y: 470, from: 5600, to: 5990 },
      animate: (root: HTMLElement) => animateKing(root, () => revealRef.current?.()),
    }),
    [],
  )
  useRun(ref, props, show)

  return (
    <div className={'ride k ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="ride-canvas">
        <div data-k="world" className="k-world">
          <svg className="k-layer" viewBox="0 0 390 844">
            <Foil />
            <Hall />
            <g data-k="carpet">
              <path d="M-40 0L40 0L230 284L-230 284Z" transform="translate(195 0)" fill="url(#k-carpet)" stroke="#1b0a22" strokeWidth="5" />
              <path d="M-34 0L-198 284M34 0L198 284" transform="translate(195 0)" stroke="url(#k-foil)" strokeWidth="9" fill="none" />
              <path d="M-26 0L-134 284M26 0L134 284" transform="translate(195 0)" stroke="#ffe483" strokeOpacity=".5" strokeWidth="2.5" strokeDasharray="2 9" fill="none" />
            </g>
            <g data-k="throne"><Throne /></g>
            <g data-k="lionL"><Lion /></g>
            <g data-k="lionR"><g transform="scale(-1 1)"><Lion /></g></g>
          </svg>
          <div data-k="man" className="k-man">
            <KingBody />
            <div data-k="head" className="k-head"><Actor player={player} /></div>
          </div>
          <svg className="k-layer" viewBox="0 0 390 844">
            <g data-k="rays">
              {Array.from({ length: RAYS }, (_, i) => (
                <path key={i} d="M0 0L-16 -460L16 -460Z" fill="#ffe9a8" opacity=".45" transform={`rotate(${(i / RAYS) * 360})`} />
              ))}
            </g>
            {Array.from({ length: SPARKLES }, (_, i) => (
              <path key={i} data-k={'spark' + i} d="M0 -12Q2 -2 12 0Q2 2 0 12Q-2 2 -12 0Q-2 -2 0 -12Z" fill="#fff7c8" stroke="#ffc233" strokeWidth="1.5" opacity="0" />
            ))}
            {Array.from({ length: COINS }, (_, i) => (
              <g key={i} data-k={'coin' + i} opacity="0"><g data-k={'coinSpin' + i}><Coin /></g></g>
            ))}
            <g data-k="w1" opacity="0">
              <text className="k-word" textAnchor="middle" stroke="#1b0a22" strokeWidth="22" strokeLinejoin="round" fill="#1b0a22" transform="translate(5 9)">وصل</text>
              <text className="k-word" textAnchor="middle" stroke="#4a0a1e" strokeWidth="16" strokeLinejoin="round" fill="#4a0a1e">وصل</text>
              <text className="k-word" textAnchor="middle" fill="url(#k-foil-v)" stroke="#fff3b0" strokeWidth="1.5">وصل</text>
            </g>
            <g data-k="w0" opacity="0">
              <text className="k-word" textAnchor="middle" stroke="#1b0a22" strokeWidth="22" strokeLinejoin="round" fill="#1b0a22" transform="translate(5 9)">الملك</text>
              <text className="k-word" textAnchor="middle" stroke="#4a0a1e" strokeWidth="16" strokeLinejoin="round" fill="#4a0a1e">الملك</text>
              <text className="k-word" textAnchor="middle" fill="url(#k-foil-v)" stroke="#fff3b0" strokeWidth="1.5">الملك</text>
            </g>
          </svg>
          <div className="k-pin">
            <div data-k="plaque" className="k-plaque">
              <FitText text={player.display_name} max={32} min={17} width={220} />
              {player.title && <div className="k-title"><TitleTag title={player.title} compact /></div>}
            </div>
          </div>
        </div>
        <svg className="k-layer" viewBox="0 0 390 844">
          <rect data-k="dark" x="-80" y="-80" width="550" height="1000" fill="#07020f" />
        </svg>
        <div className="k-pin">
          <div data-k="chip" className="k-chip">
            <AvatarFrame frameId={player.frame}>
              <PlayerAvatar avatar={player.avatar} seed={player.id} size="xl" />
            </AvatarFrame>
          </div>
        </div>
        <svg className="k-layer" viewBox="0 0 390 844">
          <g data-k="crown"><g data-k="crownTurn"><Crown /></g></g>
          <g data-k="doorL"><Door /></g>
          <g data-k="doorR"><g transform="scale(-1 1)"><Door /></g></g>
        </svg>
      </div>
    </div>
  )
}
