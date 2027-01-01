import { titleStyle, type WornTitle } from '@/economy/titles'
import { cn } from '@/lib/cn'
import './titleTag.css'

// Each strip repeats at x=120 so the fire scrolls without a seam.
function Fire() {
  return <>
    {['back', 'front'].map(layer => (
      <svg key={layer} className={`tt-fireline tt-${layer}`} viewBox="0 0 240 40" preserveAspectRatio="none">
        {[0, 120].map(x => (
          <path key={x} transform={`translate(${x})`} d="M0 28 Q7 25 5 14 Q12 18 12 24 C22 16 14 11 25 2 C21 14 36 16 32 27 Q40 23 37 15 Q46 20 45 30 C55 25 50 17 58 10 Q56 18 65 24 C74 17 66 13 76 4 C72 19 89 17 85 30 Q95 25 92 16 Q98 18 99 25 C108 21 102 14 112 8 Q108 19 120 28 V42 H0Z" />
        ))}
      </svg>
    ))}
  </>
}

function Gold() {
  return <>
    <i className="tt-reflection" />
    <i className="tt-glint" />
    <i className="tt-glint tt-late" />
    <i className="tt-gold-star tt-star-a" />
    <i className="tt-gold-star tt-star-b" />
    <i className="tt-gold-star tt-star-c" />
    <i className="tt-gold-dust tt-dust-a" />
    <i className="tt-gold-dust tt-dust-b" />
  </>
}

function Champ() {
  return <>
    <i className="tt-rays" />
    <svg className="tt-prop tt-arm" viewBox="0 0 40 40">
      <path className="tt-burst" d="M29 11 34 5M23 8 24 1M32 17 39 14" fill="none" stroke="#fff3c4" strokeWidth="2.6" strokeLinecap="round" />
      <g className="tt-flex">
        <path d="M38 24C35 23 32 23 29 24L20 25C18 21 18 18 19 14 23 13 24 5 18 3 12 1 6 4 7 10 7 12 8 13 8 15 4 21 2 28 4 34 6 38 13 39 19 38 27 39 33 38 37 37 41 35 41 26 38 24Z" fill="#ffc83d" />
        <path className="tt-bicep" d="M16 27C18 17 30 16 33 25 28 24 21 24 16 27Z" fill="#ffdf7d" />
        <path d="M8 9.500H14M8.5 13C12 15 16 15 19 13.500M13 28C15 31 19 32 22 31" fill="none" stroke="#9c4a00" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </svg>
  </>
}

function Night() {
  return <>
    <svg className="tt-skyline" viewBox="0 0 120 22" preserveAspectRatio="xMidYMax slice">
      <path d="M0 22V15H7V11H15V15H19V9C19 5 27 5 27 9V15H31V4L32.5 0 34 4V15H42V12H52V16H58V10H66V14H72V7C72 2 82 2 82 7V14H86V3L87.5 0 89 3V14H97V11H107V15H113V12H120V22Z" fill="#0d1650" />
      <path className="tt-lit" d="M10 14H12V16H10ZM45 15H47V17H45ZM61 13H63V15H61ZM100 14H102V16H100Z" fill="#ffd968" />
      <path className="tt-lit tt-late" d="M22 12H24V14H22ZM36 18H38V20H36ZM76 11H78V13H76ZM115 15H117V17H115Z" fill="#ffd968" />
    </svg>
    <i className="tt-gold-star tt-star-a" /><i className="tt-gold-star tt-star-b" /><i className="tt-gold-star tt-star-c" />
    <i className="tt-gold-dust tt-dust-a" /><i className="tt-gold-dust tt-dust-b" />
    <i className="tt-shooting" />
    <svg className="tt-prop tt-moon" viewBox="0 0 40 40">
      <path d="M27 6C15 5 5 12 5 23 5 32 12 38 21 38 28 38 33 34 35 29 24 32 17 21 27 6Z" fill="#ffd84d" />
      <path d="M8 21C9 12 16 8 23 8" fill="none" stroke="#fff4bd" strokeWidth="2.2" strokeLinecap="round" />
      <path className="tt-crown" d="M24 13 22 2 28 6 31.5 0 34 6.5 40 4 37 14Z" fill="#fff0a3" stroke="#e89f16" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  </>
}

function Volt() {
  return <>
    <svg className="tt-current" viewBox="0 0 120 40" preserveAspectRatio="none" fill="none">
      <path d="M0 12 12 6 18 9 27 3 43 7 51 4 64 8 76 3 87 7 94 4 111 10 120 5 M0 34 14 29 23 36 39 32 48 37 57 33 68 36 81 31 96 36 109 30 120 33" />
      <path d="M12 6 8 14 14 15 4 24 M109 30 114 22 108 20 116 13" />
    </svg>
    <i className="tt-charge" /><i className="tt-charge tt-late" />
    <svg className="tt-prop tt-brain" viewBox="0 0 40 40">
      <g className="tt-buzz">
        <path d="M20 9C17 5 11 6 10 10 5 10 3 15 5 19 2 23 4 29 9 30 11 35 17 35 20 32 23 35 29 35 31 30 36 29 38 23 35 19 37 15 35 10 30 10 29 6 23 5 20 9Z" fill="#ff8fc0" />
        <path d="M20 9V32M10 10C10 13 12 15 15 15M5 19C9 18 11 20 11 23M9 30C10 27 13 26 16 27M30 10C30 13 28 15 25 15M35 19C31 18 29 20 29 23M31 30C30 27 27 26 24 27" fill="none" stroke="#b32d7c" strokeWidth="2" strokeLinecap="round" />
      </g>
      <path className="tt-zap" d="M26 1 17 16H23L18 27 32 11H25L31 1Z" fill="#fff36b" stroke="#3c1a9e" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  </>
}

const CLOVER = 'M10 10C6 8 5 3 8 2 9 1.5 10 3 10 4 10 3 11 1.5 12 2 15 3 14 8 10 10 12 6 17 5 18 8 18.5 9 17 10 16 10 17 10 18.5 11 18 12 17 15 12 14 10 10 14 12 15 17 12 18 11 18.5 10 17 10 16 10 17 9 18.5 8 18 5 17 6 12 10 10 8 14 3 15 2 12 1.5 11 3 10 4 10 3 10 1.5 9 2 8 3 5 8 6 10 10Z'
function Luck() {
  return <>
    <i className="tt-reflection" />
    {['a', 'b', 'c'].map(n => <svg key={n} className={`tt-clover tt-clover-${n}`} viewBox="0 0 20 20"><path d={CLOVER} fill="#8df0a4" /></svg>)}
    <svg className="tt-prop tt-dice" viewBox="0 0 40 40">
      <g className="tt-roll">
        <rect x="5" y="5" width="30" height="30" rx="8" fill="#fffdf2" />
        <path d="M6 28C8 33 11 34 15 34H27C32 34 34 31 34 27V24C32 29 29 30 25 30H13C10 30 8 29 6 28Z" fill="#d8e6cf" />
        <g className="tt-face" fill="#132144"><circle cx="13" cy="13" r="3" /><circle cx="20" cy="20" r="3" /><circle cx="27" cy="27" r="3" /></g>
        <g className="tt-face tt-six" fill="#e8372c">{[12, 20, 28].map(y => [13.5, 26.5].map(x => <circle key={x + '-' + y} cx={x} cy={y} r="2.9" />))}</g>
      </g>
      <path className="tt-win" d="M20 0V-3M37 3 40 0M3 3 0 0" stroke="#fff3a6" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  </>
}

function Queen() {
  return <>
    <i className="tt-reflection" />
    <i className="tt-glint" />
    <i className="tt-glint tt-late" />
    <i className="tt-gold-star tt-star-a" /><i className="tt-gold-star tt-star-b" /><i className="tt-gold-star tt-star-c" />
    <svg className="tt-prop tt-royal" viewBox="0 0 40 40">
      <g className="tt-wear">
        <path d="M5 32 3 12 13 21 20 6 27 21 37 12 35 32Z" fill="#ffd23f" stroke="#c98a00" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M5 32H35V36Q20 39 5 36Z" fill="#f3a90f" />
        <path d="M9 17 13 24M31 17 27 24" fill="none" stroke="#fff3b0" strokeWidth="1.8" strokeLinecap="round" />
        <circle className="tt-jewel" cx="20" cy="28" r="3" fill="#ff3d81" />
        <circle cx="3" cy="11" r="2.4" fill="#fff6c9" /><circle cx="20" cy="5" r="2.6" fill="#fff6c9" /><circle cx="37" cy="11" r="2.4" fill="#fff6c9" />
      </g>
      <path className="tt-shine" d="M33 2V9M29.500 5.500H36.500" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  </>
}

const HEART = 'M10 17C2 11 1 6 4 3 7 1 9.500 3 10 5 10.500 3 13 1 16 3 19 6 18 11 10 17Z'
function Girl() {
  return <>
    <i className="tt-reflection" />
    {['a', 'b', 'c'].map(n => <svg key={n} className={`tt-heart tt-heart-${n}`} viewBox="0 0 20 20"><path d={HEART} fill="#ff5fa8" /></svg>)}
    <i className="tt-gold-star tt-star-a" /><i className="tt-gold-star tt-star-b" />
    <svg className="tt-prop tt-bow" viewBox="0 0 40 40">
      <g className="tt-tie">
        <path d="M20 20C13 9 3 8 3 16 3 25 13 26 20 20Z" fill="#ff5fa8" stroke="#c21f72" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20 20C27 9 37 8 37 16 37 25 27 26 20 20Z" fill="#ff5fa8" stroke="#c21f72" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20 20 9 30M20 20 31 30" fill="none" stroke="#ff8fc3" strokeWidth="5" strokeLinecap="round" />
        <path d="M9 13C11 12 13 12 15 14M25 14C27 12 29 12 31 13" fill="none" stroke="#ffd0e8" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="20" cy="20" r="4" fill="#e6368f" stroke="#c21f72" strokeWidth="1.2" />
      </g>
    </svg>
  </>
}

const FX = { fire: Fire, champ: Champ, night: Night, volt: Volt, luck: Luck, queen: Queen, girl: Girl, gold: Gold }
/** Styles with a drawing at the end of the plate. */
const PROP = new Set(['champ', 'night', 'volt', 'luck', 'queen', 'girl'])

/** `compact` leaves the drawing out where the words need all the width. */
export function TitleTag({ title, className, compact }: { title: WornTitle; className?: string; compact?: boolean }) {
  const style = titleStyle(title.sku)
  const Material = FX[style]
  return (
    <span className={cn('title-tag', `tt-${style}`, PROP.has(style) && (compact ? 'tt-compact' : 'tt-drawn'), className)} data-title={title.sku} dir="rtl">
      <span className="tt-plate">
        <span className="tt-fx" aria-hidden="true"><Material /></span>
        <span className="tt-text" dir="auto">{title.name}</span>
      </span>
    </span>
  )
}
