import { useRef } from 'react'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '../Actor'
import { faceOf } from '../anchors'
import { FitText } from '../FitText'
import type { EntranceProps } from '../types'
import { useRun } from '../useRun'
import { zaffa } from '.'
import { Tarboosh, Tassel } from './props'
import { Confetti, Front, Street } from './Stage'
import { animateZaffa } from './timeline'
import '../base.css'
import './zaffa.css'

const SHOW = {
  clip: zaffa.sound,
  duration: zaffa.duration,
  still: 3.5,
  step: 12,
  away: { y: 470, from: 5150, to: 5450 },
  animate: animateZaffa,
}

export default function Zaffa(props: EntranceProps) {
  const { player, preview = false } = props
  const ref = useRef<HTMLDivElement>(null)
  useRun(ref, props, SHOW)
  const [x, y, tilt, width] = faceOf(player.avatar).hat

  return (
    <div className={'ride zaffa ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="zaffa-shade" data-k="shade" />
      <div className="ride-canvas">
        <div data-k="world" className="zaffa-world">
          <Street />
          <div data-k="actor" className="zaffa-actor">
            <Actor player={player}>
              <g data-k="hat">
                <g transform={`translate(${x * 1.2} ${y * 1.2}) rotate(${tilt}) scale(${(width * 1.2) / 46})`}>
                  <Tarboosh />
                  <g transform="translate(3 -31)"><g data-k="tassel"><Tassel /></g></g>
                </g>
              </g>
            </Actor>
          </div>
          <Front />
          <Confetti />
          <div data-k="sign" className="zaffa-sign">
            <span data-k="word0">وسعوا</span> <span data-k="word1">للكبير</span>
          </div>
          <div data-k="board" className="zaffa-board">
            <div className="zaffa-plate">
              <FitText text={player.display_name} max={48} min={20} width={286} />
              <svg className="zaffa-marquee"><rect data-k="marquee" x="7" y="7" rx="17" /></svg>
            </div>
          </div>
          {player.title && <div data-k="title" className="zaffa-title"><TitleTag title={player.title} /></div>}
        </div>
      </div>
    </div>
  )
}
