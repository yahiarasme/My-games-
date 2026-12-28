import { AnswerRow } from '@/components/AnswerRow'
import { ReactionRoom } from '@/components/AnswerReactions'
import type { PlayerView, RoundView } from '@/lib/types'

export function LiveAnswers({ round, players, meId, waiting, stamp, refresh }: {
  stamp: boolean; waiting: string; round: RoundView; players: PlayerView[]; meId: string; refresh: () => Promise<void>
}) {
  const byId = new Map(players.map(p => [p.id, p]))
  const answers = round.live_answers ?? []
  return (
    <section className="shrink-0 overflow-hidden rounded-(--radius-card) bg-surface shadow-(--shadow-card)" aria-label="الإجابات لحد دلوقتي">
      <header className="flex items-center justify-between border-b border-line px-4 py-3 text-sm font-bold">
        <span role="status" data-stamp={stamp} className="min-w-0 truncate pe-2">{waiting || 'قشطة، وصلت!'}</span>
        <bdi dir="ltr" className="num rounded-full bg-bg px-3 py-1 text-ink-soft">{answers.length}/{round.eligible_count}</bdi>
      </header>
      {/* Reactions work here too, before the reveal; they carry over to it. */}
      <ReactionRoom.Provider value={{ id: round.id, refresh }}>
        <ol className="divide-y divide-line" aria-live="polite">
          {answers.map((entry, index) => {
            const player = byId.get(entry.player_id)
            return player && <AnswerRow key={player.id} player={player} mine={player.id === meId} answer={entry.answer}
              reactions={entry.reactions ?? []} index={index} animateIn />
          })}
        </ol>
      </ReactionRoom.Provider>
    </section>
  )
}
