import './framedStandings.css'
import { AvatarFrame } from './AvatarFrame'
import { TitleTag } from './TitleTag'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { FAKKA_ON } from '@/economy/fakka'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cn } from '@/lib/cn'
import { RANK_SWAP_MS, roundRanking } from '@/lib/ranking'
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
  frames: framesProp,
  enhancedFrames = true,
  meId,
  gained,
  animateScores = false,
  onSelect,
}: {
  players: PlayerView[]
  frames?: Readonly<Record<string, string | null>>
  enhancedFrames?: boolean
  meId: string
  /** Points gained this round, shown as +n and counted up from the previous total. */
  gained?: Record<string, number>
  animateScores?: boolean
  /** Opens a player's profile. Rows stay plain when omitted (e.g. mid-game standings). */
  onSelect?: (player: PlayerView) => void
}) {
  const reduce = useReducedMotion()
  // Room-mates' equipped frames come with the snapshot; callers may still pass their own map.
  const frames = useMemo(
    () => framesProp ?? (FAKKA_ON && players.some(p => p.frame) ? Object.fromEntries(players.map(p => [p.id, p.frame ?? null])) : undefined),
    [framesProp, players],
  )
  const [stage, setStage] = useState(animateScores && !reduce ? 0 : 2)
  useEffect(() => {
    if (!animateScores || reduce) return
    const count = window.setTimeout(() => setStage(1), 650)
    const reorder = window.setTimeout(() => setStage(2), RANK_SWAP_MS)
    return () => { clearTimeout(count); clearTimeout(reorder) }
  }, [animateScores, reduce])
  const { before, after, moves } = roundRanking(players, gained ?? {})
  const ready = reduce || stage === 2
  const ranked = ready ? after : before
  return (
    <ol className={cn('flex flex-col gap-2', frames && enhancedFrames && 'framed-standings')} aria-label="ترتيب اللاعبين">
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
              gained && p.rank === 1 && ready && 'leader',
              p.id === meId && 'ring-2 ring-ink',
            )}
          >
            <span className="num w-6 text-center text-sm font-bold text-ink-soft">{p.rank}</span>
            {(() => {
              const who = <>
                {frames?.[p.id] ? <AvatarFrame frameId={frames[p.id]}><PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" /></AvatarFrame> : <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" className="border border-black/15" />}
                <span className="flex min-w-0 flex-1 flex-col items-start">
                  <span className="max-w-full truncate text-start text-sm font-semibold">
                    {p.display_name}
                    {!gained && p.id === meId && <span className="text-ink-soft"> (أنت)</span>}
                  </span>
                  {FAKKA_ON && p.title && <TitleTag>{p.title}</TitleTag>}
                </span>
              </>
              return onSelect
                ? <button type="button" onClick={() => onSelect(p)} aria-label={`بروفايل ${p.display_name}`}
                    className="-my-1 flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl text-start">{who}</button>
                : who
            })()}
            {move !== 0 && (
              <span dir="ltr" aria-label={move > 0 ? `صعد ${move}` : `تراجع ${-move}`}
                className={cn('num flex items-center text-xs font-bold', move > 0 ? 'text-success' : 'text-error')}>
                <Arrow size={14} aria-hidden />{Math.abs(move)}
              </span>
            )}
            {gained && (
              <span dir="ltr" className={cn('num w-11 rounded-full py-1 text-center text-sm font-bold',
                plus > 0 ? 'pick-win' : plus < 0 ? 'pick-loss' : 'bg-black/5 text-ink-soft',
                stage === 0 && !reduce && 'invisible')}>
                {plus > 0 ? `+${plus}` : plus < 0 ? `−${-plus}` : '0'}
              </span>
            )}
            <span className="total min-w-12 text-center text-lg font-bold">
              <Score value={stage === 1 && !reduce ? p.score + plus : p.score} />
            </span>
          </motion.li>
        )
      })}
    </ol>
  )
}
