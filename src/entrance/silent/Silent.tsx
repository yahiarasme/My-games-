import { useRef } from 'react'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '../Actor'
import { faceOf } from '../anchors'
import { FitText } from '../FitText'
import type { EntranceProps } from '../types'
import { useRun } from '../useRun'
import { silent } from '.'
import { GLINT, Shades } from './props'
import { Alley, Boss, Dark, Eyes, Rule, Smoke } from './Stage'
import { animateSilent } from './timeline'
import '../base.css'
import './silent.css'

const SHOW = {
  clip: silent.sound,
  duration: silent.duration,
  still: 3.45,
  step: 12,
  away: { y: 422, from: 4850, to: 5000 },
  animate: animateSilent,
}

export default function Silent(props: EntranceProps) {
  const { player, preview = false } = props
  const ref = useRef<HTMLDivElement>(null)
  useRun(ref, props, SHOW)
  const face = faceOf(player.avatar)
  const gap = face.gap * 1.2
  // Lenses sit 48 apart. Wide enough to cover the eyes of every character, never wider than the head.
  const fit = Math.min(1.12, Math.max(0.42, (gap / 48) * 1.12))
  const eyes = `translate(${face.x * 1.2} ${face.y * 1.2}) rotate(${face.tilt})`

  return (
    <div className={'ride silent ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="ride-canvas">
        <Alley />
        <Dark k="dark" />
        <div data-k="stage" className="silent-stage">
          <Smoke />
          <Boss />
        </div>
        <Dark k="iris" />
        <div data-k="actor" className="silent-actor">
          <Actor player={player}>
            <g transform={eyes}>
              <g data-k="eyes"><Eyes gap={gap} /></g>
              <g data-k="shades" data-size={fit}>
                <Shades id="sl-lens" glare="glare" />
                <path data-k="glint" d={GLINT} fill="#fff" />
              </g>
            </g>
          </Actor>
        </div>
        <div data-k="near" className="silent-stage"><Smoke front /></div>
        <Rule />
        <div data-k="name" className="silent-line silent-name">
          <FitText text={player.display_name} max={56} min={22} width={334} />
        </div>
        <div data-k="line" className="silent-line silent-copy">
          <span>دخل في صمت<i data-k="dot0">.</i><i data-k="dot1">.</i><i data-k="dot2">.</i></span>
        </div>
        {player.title && <div data-k="title" className="silent-line silent-title"><TitleTag title={player.title} /></div>}
        <svg className="silent-layer" viewBox="0 0 390 844"><path data-k="spark" d={GLINT} fill="#fff6d2" /></svg>
      </div>
      <div className="silent-bar" data-k="barTop" />
      <div className="silent-bar silent-bar-low" data-k="barLow" />
    </div>
  )
}
