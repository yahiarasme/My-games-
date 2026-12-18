import { AnswerRow } from '@/components/AnswerRow'
import type { PlayerView, RoundView } from '@/lib/types'

export function LiveAnswers({ round, players, meId, waiting, stamp }: { stamp: boolean; waiting: string; round: RoundView; players: PlayerView[]; meId: string }) {
  const byId = new Map(players.map(p => [p.id, p]))
  const answers = round.live_answers ?? []
  return (
    <section className="overflow-hidden rounded-(--radius-card) bg-surface shadow-(--shadow-card)" aria-label="الإجابات لحد دلوقتي">
      <header className="flex items-center justify-between border-b border-line px-4 py-3 text-sm font-bold">
        <span role="status" data-stamp={stamp} className="min-w-0 truncate pe-2">{waiting || 'قشطة، وصلت!'}</span>
        <bdi dir="ltr" className="num rounded-full bg-bg px-3 py-1 text-ink-soft">{answers.length}/{round.eligible_count}</bdi>
      </header>
      <ol className="divide-y divide-line" aria-live="polite">
        {answers.map((entry, index) => {
          const player = byId.get(entry.player_id)
          return player && <AnswerRow key={player.id} player={player} mine={player.id === meId} answer={entry.answer} index={index} animateIn />
        })}
      </ol>
    </section>
  )
}
