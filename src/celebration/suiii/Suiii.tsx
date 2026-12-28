import { useLayoutEffect, useMemo, useRef } from 'react'
import { AvatarFrame } from '@/components/AvatarFrame'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { TitleTag } from '@/components/TitleTag'
import { Actor } from '@/entrance/Actor'
import { FitText } from '@/entrance/FitText'
import { useRun } from '@/entrance/useRun'
import type { CelebrationProps } from '../types'
import { suiii } from '.'
import { Arena, Ball, CONFETTI, CrowdRow, FIREWORK_BURSTS, FIREWORK_TINTS, Footballer, GOLD, GRASS_A, SPARKS, Tower } from './props'
import { animateSuiii } from './timeline'
import '@/entrance/base.css'
import './scene.css'

const WORD = 'SUIIIIIIIII'
const TOWERS = [38, 138, 252, 352]
const CONFETTI_TINTS = ['#ffd84a', '#18b7ae', '#ffffff', '#ff6f9c', '#ffb02e']
const GRASS = ['#2f9e4f', '#3fb860', '#1f7a37', '#58cf74']

function Defs() {
  return (
    <defs>
      <linearGradient id="su-sky" x2="0" y2="1"><stop stopColor="#060f26" /><stop offset=".6" stopColor="#0e2c55" /><stop offset="1" stopColor="#1a4a76" /></linearGradient>
      <radialGradient id="su-vignette" cx=".5" cy=".1" r=".9"><stop stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#031a10" stopOpacity=".55" /></radialGradient>
      <linearGradient id="su-cone" x2="0" y2="1"><stop stopColor="#fff9d8" stopOpacity=".7" /><stop offset="1" stopColor="#fff5b8" stopOpacity=".03" /></linearGradient>
    </defs>
  )
}

export default function Suiii(props: CelebrationProps) {
  const { player, preview = false, reveal } = props
  const ref = useRef<HTMLDivElement>(null)
  const revealRef = useRef(reveal)
  useLayoutEffect(() => {
    revealRef.current = reveal
  })
  const show = useMemo(
    () => ({
      clip: suiii.sounds[0]!,
      duration: suiii.duration,
      still: suiii.still,
      step: 12,
      away: { y: 470, from: 5600, to: 5990 },
      animate: (root: HTMLElement) => animateSuiii(root, () => revealRef.current?.()),
    }),
    [],
  )
  useRun(ref, props, show)

  return (
    <div className={'ride su ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div className="ride-canvas">
        <div data-k="world" className="su-world">
          <svg className="su-layer" viewBox="0 0 390 844">
            <Defs />
            <Arena />
            {TOWERS.map((x, i) => (
              <path key={i} data-k={'cone' + i} d={`M${x - 24} 44L${x + 16} 44L${x + 190 - i * 30} 730L${x - 230 + i * 36} 730Z`} fill="url(#su-cone)" style={{ mixBlendMode: 'screen' }} opacity="0" />
            ))}
            <g data-k="rows">
              <CrowdRow row={0} count={20} size={0.62} y={262} />
              <CrowdRow row={1} count={16} size={0.8} y={312} />
              <CrowdRow row={2} count={12} size={1.02} y={372} />
            </g>
            {TOWERS.map((x, i) => (
              <g key={i} transform={`translate(${x + 4} ${232 + (i % 2) * 6})`}><Tower k={i} /></g>
            ))}
            <rect data-k="dark" x="-80" y="-80" width="550" height="1000" fill="#030914" />
            <ellipse data-k="shadow" rx="62" ry="12" fill="#02170b" opacity=".45" />
            <g data-k="wave0"><ellipse rx="1" ry="1" fill="none" stroke="#fff" strokeWidth="9" vectorEffect="non-scaling-stroke" /></g>
            <g data-k="wave1"><ellipse rx="1" ry="1" fill="none" stroke={GOLD} strokeWidth="6" vectorEffect="non-scaling-stroke" /></g>
          </svg>
          <div data-k="man" className="su-man">
            <Footballer number="٣٣" />
            <div data-k="head" className="su-head"><Actor player={player} /></div>
          </div>
          <svg className="su-layer" viewBox="0 0 390 844">
            {Array.from({ length: 18 }, (_, i) => (
              <path key={i} data-k={'grass' + i} d="M0 -9Q5 0 0 9Q-5 0 0 -9Z" fill={GRASS[i % 4]} stroke={GRASS_A} strokeWidth="1" opacity="0" />
            ))}
            {Array.from({ length: FIREWORK_BURSTS }, (_, b) => (
              <g key={b}>
                {Array.from({ length: SPARKS }, (_, i) => (
                  <g key={i} data-k={`fw${b}_${i}`} opacity="0">
                    <path d="M-34 0H0" stroke={FIREWORK_TINTS[b]} strokeWidth="5" strokeLinecap="round" opacity=".7" />
                    <circle r="5.2" fill="#fffbe0" stroke={FIREWORK_TINTS[(b + i) % 4]} strokeWidth="2.5" />
                  </g>
                ))}
                <circle data-k={'flash' + b} r="46" fill="#fff6c8" opacity="0" />
              </g>
            ))}
            {Array.from({ length: CONFETTI }, (_, i) => (
              <rect key={i} data-k={'conf' + i} x="-6" y="-3.5" width="12" height="7" rx="1.5" fill={CONFETTI_TINTS[i % 5]} stroke="#0b1422" strokeWidth="1.2" opacity="0" />
            ))}
          </svg>
          <div className="su-pin" dir="ltr">
            <div data-k="word" className="su-word">
              {[...WORD].map((c, i) => <span key={i} data-k={'l' + i}>{c}</span>)}
            </div>
          </div>
          <div className="su-pin">
            <div data-k="board" className="su-board">
              <div className="su-board-top">بطل اللمّة</div>
              <FitText text={player.display_name} max={34} min={17} width={236} />
              {player.title && <div className="su-board-title"><TitleTag title={player.title} compact /></div>}
            </div>
          </div>
        </div>
        <svg className="su-layer su-ballLayer" viewBox="0 0 390 844">
          <g data-k="ball"><g data-k="ballSpin"><Ball /></g></g>
        </svg>
        <div className="su-pin">
          <div data-k="chip" className="su-chip">
            <AvatarFrame frameId={player.frame}>
              <PlayerAvatar avatar={player.avatar} seed={player.id} size="xl" />
            </AvatarFrame>
          </div>
        </div>
      </div>
    </div>
  )
}
