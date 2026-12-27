import { useRef } from 'react'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '../Actor'
import { faceOf } from '../anchors'
import { FitText } from '../FitText'
import type { EntranceProps } from '../types'
import { useRun } from '../useRun'
import { tuktuk } from '.'
import { Cap } from './props'
import { Alley, Bonnet, Clouds, Flying, Shout } from './Stage'
import { animateTuktuk } from './timeline'
import '../base.css'
import './tuktuk.css'

const SHOW = {
  clip: tuktuk.sound,
  duration: tuktuk.duration,
  still: 3.5,
  step: 12,
  away: { y: 470, from: 4720, to: 5050 },
  animate: animateTuktuk,
}

export default function Tuktuk(props: EntranceProps) {
  const { player, preview = false } = props
  const ref = useRef<HTMLDivElement>(null)
  useRun(ref, props, SHOW)
  const [x, y, tilt, width] = faceOf(player.avatar).hat

  return (
    <div className={'ride tuktuk ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="tuk-shade" data-k="shade" />
      <div className="ride-canvas">
        <div data-k="world" className="tuk-world">
          <Alley />
          <div data-k="actor" className="tuk-actor">
            <Actor player={player}>
              <g transform={`translate(${x * 1.2} ${y * 1.2}) rotate(${tilt}) scale(${(width * 1.2) / 46})`}>
                <g data-k="hat"><Cap /></g>
              </g>
            </Actor>
          </div>
          <Bonnet />
          {player.title && <div data-k="title" className="tuk-title"><TitleTag title={player.title} /></div>}
          <div data-k="plate" className="tuk-plate">
            <div>
              <p><span>مصر</span><span>EGYPT</span></p>
              <FitText text={player.display_name} max={42} min={14} width={250} />
            </div>
          </div>
          <Flying />
          <div data-k="sign" className="tuk-sign">
            <Shout />
            <span data-k="word0">وسّع</span> <span data-k="word1">يا عم!</span>
          </div>
          <Clouds />
        </div>
      </div>
    </div>
  )
}
