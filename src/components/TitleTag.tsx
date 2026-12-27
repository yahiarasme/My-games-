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

function Volt() {
  return <>
    <svg className="tt-current" viewBox="0 0 120 40" preserveAspectRatio="none" fill="none">
      <path d="M0 12 12 6 18 9 27 3 43 7 51 4 64 8 76 3 87 7 94 4 111 10 120 5 M0 34 14 29 23 36 39 32 48 37 57 33 68 36 81 31 96 36 109 30 120 33" />
      <path d="M12 6 8 14 14 15 4 24 M109 30 114 22 108 20 116 13" />
    </svg>
    <i className="tt-charge" /><i className="tt-charge tt-late" />
  </>
}

const FX = { fire: Fire, gold: Gold, volt: Volt }

export function TitleTag({ title, className }: { title: WornTitle; className?: string }) {
  const style = titleStyle(title.sku)
  const Material = FX[style]
  return (
    <span className={cn('title-tag', `tt-${style}`, className)} data-title={title.sku} dir="rtl">
      <span className="tt-plate">
        <span className="tt-fx" aria-hidden="true"><Material /></span>
        <span className="tt-text" dir="auto">{title.name}</span>
      </span>
    </span>
  )
}
