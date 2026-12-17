import { AnswerRow } from '@/components/AnswerRow'
import { Card } from '@/components/ui/card'
import type { PlayerView, RoundView } from '@/lib/types'
import type { AnswerGroup } from './groups'

export function UniqueReveal({ round, players, meId, animateIn, groups, busy, onReview }: {
  round: RoundView
  players: PlayerView[]
  meId: string
  animateIn: boolean
  groups: AnswerGroup[]
  busy: boolean
  onReview?: (group: AnswerGroup) => void
}) {
  const byId = new Map(players.map(p => [p.id, p]))
  const groupOf = new Map(groups.flatMap(g => g.playerIds.map(id => [id, g] as const)))
  return (
    <>
      <Card className="text-lg font-bold wrap-anywhere">{round.question.prompt}</Card>
      <ol className="divide-y divide-line overflow-hidden rounded-(--radius-card) bg-surface shadow-(--shadow-card)" aria-label="إجابات اللاعبين" aria-live="polite">
        {round.reveal?.results.map((result, index) => {
          const player = byId.get(result.player_id)
          const group = groupOf.get(result.player_id)
          return player && (
            <AnswerRow
              key={player.id}
              player={player}
              mine={player.id === meId}
              answer={result.answer}
              result={result}
              index={index}
              animateIn={animateIn}
              busy={busy}
              onReview={group && onReview ? () => onReview(group) : undefined}
            />
          )
        })}
      </ol>
    </>
  )
}
