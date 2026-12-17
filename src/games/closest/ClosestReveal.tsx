import { AnswerRow } from '@/components/AnswerRow'
import { Card } from '@/components/ui/card'
import { formatNumber } from '@/lib/numbers'
import type { PlayerView, RoundView } from '@/lib/types'

export function ClosestReveal({ round, players, meId, animateIn, busy, onReview }: {
  round: RoundView
  players: PlayerView[]
  meId: string
  animateIn: boolean
  busy: boolean
  onReview?: (playerId: string, correct: boolean) => void
}) {
  const reveal = round.reveal
  if (!reveal) return null
  const byId = new Map(players.map(p => [p.id, p]))
  return (
    <>
      <Card className="text-lg font-bold wrap-anywhere">
        <p>{round.question.prompt}</p>
        <p className="mt-1 text-[#227749]">
          <span className="sr-only">الإجابة الصحيحة</span>
          <bdi dir="ltr" className="num">{formatNumber(reveal.numeric_target)}</bdi> {round.question.unit}
        </p>
      </Card>
      <ol className="divide-y divide-line overflow-hidden rounded-(--radius-card) bg-surface shadow-(--shadow-card)" aria-label="إجابات اللاعبين">
        {reveal.results.map((result, index) => {
          const player = byId.get(result.player_id)
          return player && (
            <AnswerRow
              key={player.id}
              player={player}
              mine={player.id === meId}
              answer={result.answer === null ? null : formatNumber(result.value)}
              result={result}
              index={index}
              animateIn={animateIn}
              busy={busy}
              onReview={onReview}
            />
          )
        })}
      </ol>
    </>
  )
}
