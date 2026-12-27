import type { CSSProperties } from 'react'
import { titleStyle, type TitleStyle, type WornTitle } from '@/economy/titles'
import { cn } from '@/lib/cn'
import './titleTag.css'

const v = (vars: Record<string, string | number>) => vars as CSSProperties

/** x and width in % of the badge, height in em, then speed and phase so no two tongues move together. */
const FLAMES = [
  [-1, 17, .95, .9, 0], [10, 19, 1.4, .74, .3], [23, 18, 1.1, .86, .55], [35, 22, 1.7, .7, .15],
  [51, 19, 1.2, .82, .42], [63, 21, 1.5, .76, .08], [77, 17, 1, .92, .6], [87, 15, .85, .8, .25],
]
const EMBERS = [[16, 1.5, 0], [42, 1.9, .7], [66, 1.6, 1.1], [84, 2.1, .4]]
const STARS = [[-3, -18, .95, 0], [30, 78, .6, .9], [72, -30, .7, 1.5], [93, 55, .9, .5]]

function Fire() {
  return <>
    {FLAMES.map(([x, w, h, t, d], i) => (
      <svg key={i} className="tt-flame" viewBox="0 0 20 30" preserveAspectRatio="none"
        style={v({ insetInlineStart: x + '%', width: w + '%', height: h + 'em', '--t': t + 's', '--d': -d + 's' })}>
        <path fill="#ff4d1c" d="M10 0C12 7 20 12 19 22c-.6 6-4 8-9 8s-9-2-9-9c0-6 5-7 5-13 2 1 3 3 3 5 2-3 2-8 1-13Z" />
        <path className="tt-core" fill="#ffc42e" d="M11 9c1 5 6 7 5 13-.5 5-3 8-6 8s-6-3-6-8c0-4 4-5 4-9 1 1 2 2 2 4 1-3 1-5 1-8Z" />
      </svg>
    ))}
    {EMBERS.map(([x, t, d], i) => <i key={i} className="tt-ember" style={v({ insetInlineStart: x + '%', '--t': t + 's', '--d': -d + 's' })} />)}
  </>
}

function Stars() {
  return <>{STARS.map(([x, y, s, d], i) => (
    <svg key={i} className="tt-star" viewBox="0 0 20 20"
      style={v({ insetInlineStart: x + '%', top: y + '%', width: s + 'em', '--d': -d + 's' })}>
      <path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" fill="#fff7c2" stroke="#132144" strokeWidth="1.6" />
    </svg>
  ))}</>
}

const ARCS = ['M0 6 12 3 20 9 34 2 45 8 58 4 70 10 82 3 100 6', 'M0 5 9 9 22 2 31 8 47 3 60 10 73 4 88 9 100 5']
function Arcs() {
  return <>
    {['top', 'bottom'].flatMap(side => ARCS.map((d, i) => (
      <svg key={side + i} className={`tt-arc tt-arc-${side}`} viewBox="0 0 100 12" preserveAspectRatio="none"
        style={v({ '--d': -(i * .55 + (side === 'top' ? 0 : .3)) + 's' })}>
        <path d={d} vectorEffect="non-scaling-stroke" />
      </svg>
    )))}
    {['start', 'end'].map(side => (
      <svg key={side} className={`tt-bolt tt-bolt-${side}`} viewBox="0 0 16 24">
        <path d="M10 1 2 13h5L5 23 14 9H9Z" fill="#ffe14a" stroke="#132144" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ))}
  </>
}

const FX: Record<TitleStyle, () => React.JSX.Element> = { fire: Fire, gold: Stars, volt: Arcs }

/** An animated badge worn under a name. Sized in em: set the font size to scale all of it. */
export function TitleTag({ title, className }: { title: WornTitle; className?: string }) {
  const style = titleStyle(title.sku)
  const Fx = FX[style]
  return (
    <span className={cn('title-tag', `tt-${style}`, className)} data-title={title.sku}>
      <span className="tt-fx" aria-hidden="true"><Fx /></span>
      <span className="tt-plate"><span className="tt-text">{title.name}</span></span>
    </span>
  )
}
