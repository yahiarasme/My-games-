import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cn } from '@/lib/cn'
import { roundRanking } from '@/lib/ranking'
import type { PlayerView } from '@/lib/types'

function Score({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(value)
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
  const reduce = useReducedMotion()
  const [stage, setStage] = useState(animateScores && !reduce ? 0 : 2)
  useEffect(() => {
    if (!animateScores || reduce) return
    const count = window.setTimeout(() => setStage(1), 650)
    const reorder = window.setTimeout(() => setStage(2), 1300)
    return () => { clearTimeout(count); clearTimeout(reorder) }
  }, [animateScores, reduce])
  const { before, after, moves } = roundRanking(players, gained ?? {})
  const ready = reduce || stage === 2
  const ranked = ready ? after : before
  return (
    <ol className="flex flex-col gap-2" aria-label="ترتيب اللاعبين">
      {ranked.map((p) => {
        const plus = gained?.[p.id] ?? 0
        const move = gained && ready ? moves.get(p.id) ?? 0 : 0
        const Arrow = move > 0 ? ArrowUp : ArrowDown
        return (
          <motion.li
            key={p.id}
            layout={reduce ? false : 'position'}
            transition={{ layout: { duration: 0.72, ease: [0.22, 0.8, 0.25, 1] } }}
            style={{ zIndex: move > 0 ? 1 : 0 }}
            className={cn(
              'relative flex items-center gap-2 rounded-2xl bg-surface px-3 py-2.5 ring-1 ring-line',
              gained && p.rank === 1 && ready && 'bg-[#fff3d4]',
              p.id === meId && 'ring-2 ring-ink',
            )}
          >
            <span className="num w-6 text-center text-sm font-bold text-ink-soft">{p.rank}</span>
            <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" className="border border-black/15" />
            <span className="min-w-0 flex-1 truncate text-start text-sm font-semibold">
              {p.display_name}
              {!gained && p.id === meId && <span className="text-ink-soft"> (أنت)</span>}
            </span>
            {move !== 0 && (
              <span dir="ltr" aria-label={move > 0 ? `صعد ${move}` : `تراجع ${-move}`}
                className={cn('num flex items-center text-xs font-bold', move > 0 ? 'text-[#17623b]' : 'text-[#a52e2e]')}>
                <Arrow size={14} aria-hidden />{Math.abs(move)}
              </span>
            )}
            {gained && (
              <span dir="ltr" className={cn('num w-11 rounded-full py-1 text-center text-sm font-bold',
                plus > 0 ? 'bg-[#ddf6e7] text-[#17623b]' : plus < 0 ? 'bg-[#ffe3e3] text-[#9e3030]' : 'bg-black/5 text-ink-soft',
                stage === 0 && !reduce && 'invisible')}>
                {plus > 0 ? `+${plus}` : plus < 0 ? `−${-plus}` : '0'}
              </span>
            )}
            <span className="min-w-12 text-center text-lg font-bold">
              <Score value={stage === 1 && !reduce ? p.score + plus : p.score} />
            </span>
          </motion.li>
        )
      })}
    </ol>
  )
}
