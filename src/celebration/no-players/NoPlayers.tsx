import { useLayoutEffect, useMemo, useRef } from 'react'
import { AvatarFrame } from '@/components/AvatarFrame'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '@/entrance/Actor'
import { FitText } from '@/entrance/FitText'
import { useRun } from '@/entrance/useRun'
import type { CelebrationProps } from '../types'
import { noPlayers } from '.'
import { Body, Over } from './Reader'
import { Air, Buildup, Cafe, Flyer, Furniture } from './Stage'
import { animateNoPlayers } from './timeline'
import '@/entrance/base.css'
import './scene.css'

export default function NoPlayers(props: CelebrationProps) {
  const { player, preview = false, reveal } = props
  const ref = useRef<HTMLDivElement>(null)
  const revealRef = useRef(reveal)
  useLayoutEffect(() => {
    revealRef.current = reveal
  })
  const show = useMemo(
    () => ({
      clip: noPlayers.sounds[0]!,
      duration: noPlayers.duration,
      still: noPlayers.still,
      step: 12,
      away: { y: 470, from: 5600, to: 5990 },
      animate: (root: HTMLElement) => animateNoPlayers(root, () => revealRef.current?.()),
    }),
    [],
  )
  useRun(ref, props, show)

  return (
    <div className={'ride np ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="ride-canvas">
        <div data-k="world" className="np-world">
          <Cafe />
          <div className="np-pin"><div data-k="w0" className="np-word">مفيش</div></div>
          <div className="np-pin"><div data-k="w1" className="np-word np-word-2">لعيبة</div></div>
          <Furniture />
          <div data-k="actor" className="np-actor">
            <Body />
            <div data-k="head" className="np-head"><Actor player={player} /></div>
            <Over />
          </div>
          <Air />
          <div className="np-pin">
            <div data-k="plaque" className="np-plaque">
              <FitText text={player.display_name} max={34} min={17} width={212} />
              {player.title && <div className="np-title"><TitleTag title={player.title} compact /></div>}
            </div>
          </div>
        </div>
        <div data-k="shade" className="np-shade" />
        <Buildup />
        <Flyer />
        <div className="np-pin">
          <div data-k="chip" className="np-chip">
            <AvatarFrame frameId={player.frame}>
              <PlayerAvatar avatar={player.avatar} seed={player.id} size="xl" />
            </AvatarFrame>
          </div>
        </div>
      </div>
    </div>
  )
}
