import { AnimatePresence, motion } from 'motion/react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cn } from '@/lib/cn'
import type { PlayerView, RoundView } from '@/lib/types'

/**
 * Shown to a player who has already answered: everyone's answers so far, as they arrive.
 * The server only sends these to players who have submitted; verdicts and the key wait for the reveal.
 */
export function LiveAnswers({ round, players, meId }: { round: RoundView; players: PlayerView[]; meId: string }) {
  const byId = new Map(players.map((p) => [p.id, p]))
  const answers = round.live_answers ?? []
  const waiting = Math.max(0, round.eligible_count - answers.length)

  return (
    <section className="flex flex-col gap-2" aria-label="الإجابات حتى الآن" aria-live="polite">
      <h2 className="font-bold">الإجابات لحد دلوقتي</h2>
      {round.my_submission?.point_pick != null && (
        <p className="text-sm text-ink-soft">قيمة إجابتك <strong className="num">{round.my_submission.point_pick}</strong></p>
      )}
      <ol className="flex flex-col divide-y divide-line rounded-(--radius-card) bg-surface px-4 shadow-(--shadow-card)">
        <AnimatePresence initial={false}>
          {answers.map((a) => {
            const p = byId.get(a.player_id)
            if (!p) return null
            return (
              <motion.li
                key={a.player_id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="flex items-center gap-3 py-3"
              >
                <PlayerAvatar avatar={p.avatar} seed={p.id} size="md" />
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-sm', a.player_id === meId && 'font-bold')}>
                    {p.display_name}
                    {a.player_id === meId && <span className="text-ink-soft"> (أنت)</span>}
                  </p>
                  <p className="text-xl font-bold break-words">{a.answer}</p>
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
      <p className="text-center text-sm text-ink-soft">
        {waiting > 0 ? `لسه ${waiting} بيجاوبوا… الحكم بعد ما الوقت يخلص أو الكل يجاوب.` : 'الكل جاوب…'}
      </p>
    </section>
  )
}
