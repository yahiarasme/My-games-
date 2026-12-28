import { motion, useReducedMotion } from 'motion/react'
import { Crown } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { AvatarFrame } from '@/components/AvatarFrame'
import { TitleTag } from '@/components/TitleTag'
import { FAKKA_ON } from '@/economy/fakka'
import { podiumOf, type rankPlayers } from '@/lib/ranking'
import type { PlayerView } from '@/lib/types'
import { cn } from '@/lib/cn'
import type { ReactNode } from 'react'

const STEP_HEIGHT = ['h-28', 'h-20', 'h-16']
const STEP_COLOR = ['bg-reward', 'bg-(--sky)', 'bg-primary']

/** `act` is a winner's victory celebration. It plays on that winner's own step and moves the parts named `data-k`. */
export function Podium({ players, celebrate, act }: {
  players: PlayerView[]; celebrate: boolean; act?: { player: string; node: ReactNode } | null
}) {
  const reduce = useReducedMotion()
  const top = podiumOf(players)
  // RTL row: first child renders on the right → 2nd on the right, 1st centre, 3rd left.
  const order = [top[1], top[0], top[2]].filter(Boolean) as ReturnType<typeof rankPlayers>

  return (
    <div className="relative">
      {celebrate && !reduce && <Confetti />}
      <div className="flex items-end justify-center gap-3 pt-8">
        {order.map((p) => {
          const place = p.rank - 1
          return (
            <motion.div
              key={p.id}
              initial={celebrate && !reduce ? { y: 60, opacity: 0 } : false}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: celebrate ? 0.15 * (2 - Math.min(place, 2)) : 0, type: 'spring', stiffness: 220, damping: 20 }}
              data-podium={p.id}
              className={cn('relative flex min-w-0 w-24 flex-col items-center gap-2', act?.player === p.id && 'z-10')}
            >
              {place === 0 && <span data-k="crown" className="relative z-10"><Crown size={36} fill="var(--yellow)" aria-hidden /></span>}
              <span data-k="avatar" className="relative z-10 flex"><AvatarFrame frameId={FAKKA_ON ? p.frame : null}>
                <PlayerAvatar celebrate={celebrate && place === 0} avatar={p.avatar} seed={p.id} size={place === 0 ? 'xl' : 'lg'} />
              </AvatarFrame></span>
              <span data-k="label" className="relative z-10 flex w-full flex-col items-center gap-2">
              <span className="w-full truncate text-center text-sm font-semibold">{p.display_name}</span>
              {FAKKA_ON && p.title && <TitleTag title={p.title} compact />}
              </span>
              <div
                data-k="step"
                className={`flex w-full origin-bottom flex-col items-center justify-start rounded-t-2xl border-2 border-ink pt-2 ${STEP_HEIGHT[Math.min(place, 2)]} ${STEP_COLOR[Math.min(place, 2)]}`}
              >
                <span className="num text-2xl font-bold">{p.rank}</span>
                <span className="text-xs font-medium"><span className="num" dir="ltr">{p.score}</span> نقطة</span>
              </div>
              {act?.player === p.id && act.node}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

/** Bounded, non-blocking confetti: 28 pieces, plays once. */
export function Confetti() {
  const pieces = Array.from({ length: 28 }, (_, i) => ({
    id: i,
    x: (i * 37) % 100,
    rotate: (i * 131) % 360,
    delay: (i % 7) * 0.05,
    color: ['var(--orange)', 'var(--yellow)', 'var(--sky)', 'var(--navy)'][i % 4],
  }))
  return (
    <div className="pointer-events-none absolute inset-x-0 -top-4 h-72 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute top-0 block h-3 w-2 rounded-sm"
          style={{ left: `${p.x}%`, backgroundColor: p.color }}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{ y: 280, opacity: 0, rotate: p.rotate + 360 }}
          transition={{ duration: 1.2, delay: p.delay, ease: 'easeIn' }}
        />
      ))}
    </div>
  )
}
