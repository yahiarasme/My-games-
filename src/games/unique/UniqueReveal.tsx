import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { AnswerRow } from '@/components/AnswerRow'
import { Card } from '@/components/ui/card'
import { CommonWords } from '@/games/common/CommonWords'
import type { Incident, PlayerView, RoundView } from '@/lib/types'

export function UniqueReveal({ round, players, meId, animateIn, busy, onReview, flags }: {
  round: RoundView
  players: PlayerView[]
  meId: string
  animateIn: boolean
  busy: boolean
  onReview?: (playerId: string, correct: boolean) => void
  /** host only */
  flags?: Map<string, Incident[]>
}) {
  const byId = new Map(players.map(p => [p.id, p]))
  const answers = round.reveal?.accepted_answers ?? []
  const [expanded, setExpanded] = useState(false)
  return (
    <>
      <Card className="wrap-anywhere">
        <p className="text-lg font-bold">{round.question.prompt}</p>
        {round.game_type === 'common' && (
          <div className="mt-2"><CommonWords words={round.question.options ?? []} /></div>
        )}
        {answers.length > 0 && (
          <div className="mt-2 flex items-start gap-2 border-t border-line pt-2 text-sm text-ink-soft">
            <div className="min-w-0 flex-1 self-center">
              <span className="font-semibold text-success">الإجابات الصح </span>
              <span id="answer-key" className={expanded || answers.length <= 5 ? '' : 'line-clamp-2'}>
                {(expanded ? answers : answers.slice(0, 5)).join('، ')}
              </span>
            </div>
            {answers.length > 5 && (
              <button type="button" aria-expanded={expanded} aria-controls="answer-key"
                onClick={() => setExpanded(!expanded)}
                className="flex min-h-10 shrink-0 items-center gap-1 font-semibold text-ink">
                {expanded ? 'لمّ الإجابات' : `الكل (${answers.length})`}
                <ChevronDown aria-hidden className={expanded ? 'size-4 rotate-180' : 'size-4'} />
              </button>
            )}
          </div>
        )}
      </Card>
      <ol className="divide-y divide-line overflow-hidden rounded-(--radius-card) bg-surface shadow-(--shadow-card)" aria-label="إجابات اللاعبين" aria-live="polite">
        {round.reveal?.results.map((result, index) => {
          const player = byId.get(result.player_id)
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
              onReview={onReview}
              flags={flags?.get(player.id)}
            />
          )
        })}
      </ol>
    </>
  )
}
