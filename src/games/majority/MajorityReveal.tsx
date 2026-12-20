import { motion, useReducedMotion } from 'motion/react'
import { AnswerRow } from '@/components/AnswerRow'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import type { Incident, PlayerView, RoundView } from '@/lib/types'
import { majorityRound } from './majority'

/** Bars for every option (most votes first), then each player's row. No host review in this game. */
export function MajorityReveal({ round, players, meId, animateIn, flags }: {
  round: RoundView
  players: PlayerView[]
  meId: string
  animateIn: boolean
  busy: boolean
  onReview?: (playerId: string, correct: boolean) => void
  /** host only */
  flags?: Map<string, Incident[]>
}) {
  const reduce = useReducedMotion()
  const reveal = round.reveal
  if (!reveal) return null
  const byId = new Map(players.map(p => [p.id, p]))
  const { bars, kind, total } = majorityRound(reveal.options ?? [], reveal.results)
  const animate = animateIn && !reduce

  return (
    <>
      <Card className="flex flex-col gap-3">
        <p className="text-lg font-bold wrap-anywhere">{round.question.prompt}</p>
        {kind !== 'normal' && (
          <motion.p
            initial={animate ? { scale: 0.9, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.5, type: 'spring', stiffness: 400, damping: 22 }}
            className={cn('rounded-xl px-3 py-2 text-center text-sm font-bold', kind === 'unanimous' ? 'bg-reward' : 'bg-line')}
          >
            {kind === 'unanimous' ? 'الشلة كلها على قلب واحد 🎉' : 'كل واحد في حتة! محدش كسب المرة دي'}
          </motion.p>
        )}
        <ol className="flex flex-col gap-2" aria-label="الأصوات">
          {bars.map((bar, index) => {
            const voters = reveal.results.filter(r => r.answer === bar.text)
            const share = total ? bar.votes / total : 0
            return (
              <li key={bar.text} className="relative overflow-hidden rounded-xl bg-bg ring-1 ring-line"
                aria-label={`${bar.text}: ${bar.votes} ${bar.votes === 1 ? 'صوت' : 'أصوات'}${bar.winner ? '، الأغلبية' : ''}`}>
                <motion.span
                  aria-hidden
                  initial={animate ? { width: 0 } : false}
                  animate={{ width: `${Math.max(share * 100, bar.votes ? 4 : 0)}%` }}
                  transition={{ delay: 0.1 + index * 0.06, duration: 0.5, ease: 'easeOut' }}
                  className={cn('absolute inset-y-0 start-0', bar.winner ? 'bg-reward' : 'bg-line')}
                />
                <div aria-hidden className="relative flex min-h-12 items-center gap-2 px-3 py-1.5">
                  <bdi className="min-w-0 flex-1 font-bold wrap-anywhere">{bar.text}</bdi>
                  {bar.winner && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-white">الأغلبية 👑</span>}
                  <span className="flex shrink-0 -space-x-2 rtl:space-x-reverse">
                    {voters.slice(0, 4).map(v => {
                      const p = byId.get(v.player_id)
                      return p && <PlayerAvatar key={p.id} avatar={p.avatar} seed={p.id} size="sm" className="size-7 border-2 border-surface text-sm" />
                    })}
                  </span>
                  {voters.length > 4 && <span className="num text-xs text-ink-soft">+{voters.length - 4}</span>}
                  <span className="num w-6 shrink-0 text-end text-base font-bold">{bar.votes}</span>
                </div>
              </li>
            )
          })}
        </ol>
      </Card>
      <ol className="divide-y divide-line overflow-hidden rounded-(--radius-card) bg-surface shadow-(--shadow-card)" aria-label="إجابات اللاعبين">
        {reveal.results.map((result, index) => {
          const player = byId.get(result.player_id)
          return player && (
            <AnswerRow
              key={player.id}
              player={player}
              mine={player.id === meId}
              answer={result.answer}
              result={result}
              note={result.outcome === 'alone' ? 'خالف تُعرف 😎' : undefined}
              index={index}
              animateIn={animateIn}
              flags={flags?.get(player.id)}
            />
          )
        })}
      </ol>
    </>
  )
}
