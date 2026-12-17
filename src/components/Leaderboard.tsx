import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cn } from '@/lib/cn'
import { rankPlayers } from '@/lib/ranking'
import type { PlayerView } from '@/lib/types'

function Score({ value, animateFrom }: { value: number; animateFrom?: number }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(animateFrom ?? value)
  const text = useTransform(mv, (v) => String(Math.round(v)))
  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return
    }
    const controls = animate(mv, value, { duration: 0.5, ease: 'easeOut' })
    return () => controls.stop()
  }, [value, reduce, mv])
  return <motion.span className="num" dir="ltr">{text}</motion.span>
}

export function Leaderboard({
  players,
  meId,
  gained,
  animateScores = false,
}: {
  players: PlayerView[]
  meId: string
  /** Points gained this round, shown as +n and counted up from the previous total. */
  gained?: Record<string, number>
  animateScores?: boolean
}) {
  const ranked = rankPlayers(players)
  return (
    <ol className="flex flex-col gap-2" aria-label="ترتيب اللاعبين">
      {ranked.map((p) => {
        const plus = gained?.[p.id] ?? 0
        return (
          <motion.li
            key={p.id}
            layout
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className={cn(
              'flex items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 ring-1 ring-line',
              p.id === meId && 'ring-2 ring-ink',
            )}
          >
            <span className="num w-6 text-center text-sm font-bold text-ink-soft">{p.rank}</span>
            <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" />
            <span className="flex-1 truncate font-medium">
              {p.display_name}
              {p.id === meId && <span className="text-ink-soft"> (أنت)</span>}
            </span>
            {plus !== 0 && (
              <span
                dir="ltr"
                className={cn('num rounded-full px-2 py-0.5 text-xs font-bold text-ink', plus > 0 ? 'bg-success/20' : 'bg-error/20')}
              >
                {plus > 0 ? `+${plus}` : `−${-plus}`}
              </span>
            )}
            <span className="min-w-8 text-end text-lg font-bold">
              <Score value={p.score} animateFrom={animateScores ? p.score - plus : undefined} />
            </span>
          </motion.li>
        )
      })}
    </ol>
  )
}
