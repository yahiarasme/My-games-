import { useRef } from 'react'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '../Actor'
import { faceOf } from '../anchors'
import { FitText } from '../FitText'
import type { EntranceProps } from '../types'
import { useEmptySeat } from '../useEmptySeat'
import { useRun } from '../useRun'
import { superstar } from '.'
import beats from './beats.json'
import { BowTie, StarShades } from './props'
import { Beams, BigCamera, Encore, House, Marquee, Poster, Premiere, Press, Print, Stamp, Suit } from './Stage'
import { animateSuperstar } from './timeline'
import '../base.css'
import './superstar.css'

const SHOW = {
  clip: superstar.sound,
  duration: superstar.duration,
  still: 3.75,
  step: 12,
  away: { y: 470, from: 5550, to: 5850 },
  animate: animateSuperstar,
}

export default function Superstar(props: EntranceProps) {
  const { player, preview = false } = props
  const ref = useRef<HTMLDivElement>(null)
  useRun(ref, props, SHOW)
  useEmptySeat(props, beats.home)
  const { x, y, gap, tilt } = faceOf(player.avatar)
  // Oversized on purpose, but they still sit on the face they were bought for.
  const seat = `translate(${x * 1.2} ${y * 1.2}) rotate(${tilt}) scale(${Math.min(1, Math.max(0.5, (gap * 1.2) / 36))})`

  return (
    <div className={'ride superstar ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="star-shade" data-k="shade" />
      <div className="ride-canvas">
        <div data-k="world" className="star-world">
          <Premiere />
          <div data-k="sign" className="star-sign">
            <Marquee />
            <div className="star-billing"><span data-k="word0">بطولة</span><span data-k="word1">النجم</span></div>
            <div className="star-name star-ink" data-k="nameInk"><FitText text={player.display_name} max={86} min={30} width={290} /></div>
            <div className="star-name star-fill" data-k="nameFill"><FitText text={player.display_name} max={86} min={30} width={290} /></div>
          </div>
          <Beams />
          <div data-k="actor" className="star-actor">
            <Suit />
            <div data-k="head" className="star-collar">
              <Actor player={player}><g transform={seat}><g data-k="shades"><StarShades id="ss-lens" /></g></g></Actor>
            </div>
            <svg viewBox="-60 -108 120 120" className="actor-over"><g data-k="bow"><BowTie /></g></svg>
          </div>
          {player.title && <div data-k="title" className="star-title"><TitleTag title={player.title} /></div>}
          <House />
          <Press />
          <Poster />
          <BigCamera />
        </div>
        <div data-k="photo" className="star-photo">
          <Print />
          <div className="star-face"><Actor player={player}><g transform={seat}><StarShades id="ss-print" /></g></Actor></div>
          <Stamp />
        </div>
        <Encore />
      </div>
    </div>
  )
}
