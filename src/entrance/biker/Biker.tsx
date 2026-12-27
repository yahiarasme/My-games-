import { useEffect, useRef } from 'react'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '../Actor'
import { faceOf } from '../anchors'
import { FitText } from '../FitText'
import type { EntranceProps } from '../types'
import { useEmptySeat } from '../useEmptySeat'
import { useRun } from '../useRun'
import { biker } from '.'
import beats from './beats.json'
import { INK, PINK, SUN, VIOLET, Wraps } from './props'
import { FrontOver, FrontUnder, Glory, Leaving, Side, Street, Warning, Weather } from './Stage'
import { animateBiker } from './timeline'
import '../base.css'
import './biker.css'

const SHOW = {
  clip: biker.sound,
  duration: biker.duration,
  still: 4.55,
  step: 12,
  away: { y: 470, from: 5640, to: 5940 },
  animate: animateBiker,
}

/** The engine is heard in the lobby before it is seen: the rows themselves rattle, harder as it gets closer. */
function useRattle(preview: boolean) {
  useEffect(() => {
    if (preview || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rows = [...document.querySelectorAll('[id^=ride-to-]')].map((node) => node.closest('li') ?? node)
    const running = rows.map((row, i) =>
      row.animate(
        Array.from({ length: 23 }, (_, k) => ({ translate: `${(Math.sin(k * 2.6 + i) * k * 0.13).toFixed(2)}px ${(Math.cos(k * 3.1 + i * 2) * k * 0.1).toFixed(2)}px` })).concat({ translate: '0px 0px' }),
        { duration: 620 },
      ),
    )
    return () => running.forEach((a) => a.cancel())
  }, [preview])
}

export default function Biker(props: EntranceProps) {
  const { player, preview = false } = props
  const ref = useRef<HTMLDivElement>(null)
  useRun(ref, props, SHOW)
  useEmptySeat(props, beats.home)
  useRattle(preview)
  const { x, y, gap, tilt } = faceOf(player.avatar)
  const own = player.avatar === 'eggplant' && !player.frame ? ' bike-own' : ''

  return (
    <div className={'ride biker ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="bike-shade" data-k="shade" />
      <div className="ride-canvas">
        <div data-k="world" className="bike-world">
          <Street />
          <Warning />
          <Glory />
          <div data-k="sign" className="bike-sign">
            <svg className="bike-decal" viewBox="-195 -105 390 210" width="390" height="210" strokeLinejoin="round" strokeLinecap="round" fill="none">
              <g data-k="swoosh"><path d="M-186 -16L-128 -86L138 -92L186 -26L150 14L-150 18Z" fill={VIOLET} stroke={INK} strokeWidth="8" /><path d="M-160 -22L-116 -72L10 -76" stroke="#d6b0ff" strokeWidth="7" /></g>
              <g data-k="peel"><path d="M-174 60H-140M-182 74H-146M140 78H176M146 92H168" stroke={INK} strokeWidth="12" /><path d="M-174 60H-140M-182 74H-146" stroke={PINK} strokeWidth="6" /><path d="M140 78H176M146 92H168" stroke={SUN} strokeWidth="6" /></g>
            </svg>
            <div className="bike-words"><span data-k="word0">عريس</span><span data-k="word1">الجنّة</span></div>
            <div data-k="name" className="bike-name"><FitText text={player.display_name} max={42} min={15} width={262} /></div>
          </div>
          <div data-k="sideBike" className="bike-body">
            <Side />
            <div data-k="sideHead" className={'bike-head' + own}><Actor player={player} /></div>
          </div>
          <div data-k="frontBike" className="bike-body">
            <FrontUnder />
            <div data-k="frontHead" className={'bike-head' + own}>
              <Actor player={player}>
                <g transform={`translate(${x * 1.2} ${y * 1.2}) rotate(${tilt}) scale(${Math.min(1, Math.max(own ? 0.38 : 0.5, (gap * 1.2) / 38))})`}><g data-k="wraps"><Wraps id="bk-lens" /></g></g>
              </Actor>
            </div>
            <FrontOver />
          </div>
          {player.title && <div data-k="title" className="bike-title"><TitleTag title={player.title} /></div>}
          <Weather />
        </div>
        <Leaving />
      </div>
    </div>
  )
}
