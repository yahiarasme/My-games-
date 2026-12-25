import "./badgeMotion.css"
import { cn } from '@/lib/cn'
import type { TrackId } from '@/lib/profileStats'

// Square cells, three across and two down. The last cell is the lock.
const CELL: Record<TrackId, number> = { wins: 0, matches: 1, podiums: 2, streak: 3, crowd: 4 }
const METAL = ['', '#ffa471', '#e2eaff', '#ffda20', '#58ecff']

export function BadgeMedal({ track, tier, size = 72, className }: { track: TrackId; tier: number; size?: number; className?: string }) {
  const cell = CELL[track]
  const sprite = { backgroundImage: 'url(/profile-stickers.webp)', backgroundSize: '300% 200%' }
  return <span aria-hidden className={cn(`relative inline-block shrink-0 badge-${track}`, className)}
    style={{ width: size, height: size * 1.2 }}>
    <span className="badge-art absolute inset-x-0 top-0 aspect-square" style={{
      ...sprite, backgroundPosition: `${cell % 3 * 50}% ${cell < 3 ? 0 : 100}%`,
      filter: tier ? 'drop-shadow(0 2px 1px #091b4833)' : 'grayscale(1) opacity(.38)',
    }} />
    {tier === 0
      ? <span className="absolute bottom-[5%] left-[29%] w-[42%] aspect-square"
          style={{ ...sprite, backgroundPosition: '100% 100%' }} />
      : <svg viewBox="0 0 100 32" className="absolute inset-x-0 bottom-0 w-full">
          <rect x={44 - tier * 10} y="2" width={12 + tier * 20} height="28" rx="14"
            fill="#091b48" stroke="white" strokeWidth="3" />
          {Array.from({ length: tier }, (_, i) => <path key={i}
            transform={`translate(${60 - tier * 10 + i * 20} 16)`}
            fill={METAL[tier]} stroke={METAL[tier]} strokeWidth="2" strokeLinejoin="round"
            d={tier === 4 ? 'M0 -9 7 0 0 9 -7 0Z' : 'M0 -8 2 -3 8 -2 4 2 5 8 0 5 -5 8 -4 2 -8 -2 -2 -3Z'} />)}
        </svg>}
  </span>
}
