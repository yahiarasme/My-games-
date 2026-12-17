import { Trophy } from 'lucide-react'
import { useState } from 'react'
import { Leaderboard } from '@/components/Leaderboard'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { ClosestReveal } from '@/games/closest/ClosestReveal'
import { groupAnswers } from '@/games/unique/groups'
import { UniqueReveal } from '@/games/unique/UniqueReveal'
import { useAction } from '@/hooks/useAction'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { api } from '@/lib/api'
import type { RoomSnapshot, RoundView } from '@/lib/types'

export function Reveal({ snap, round, refresh }: { snap: RoomSnapshot; round: RoundView; refresh: () => Promise<void> }) {
  const firstSeen = useFirstSeen(`reveal:${round.id}`)
  const { busy, error, run } = useAction(refresh)
  const isLast = round.is_final || (round.round_number >= round.total_rounds && !round.next_is_final)
  const [standings, setStandings] = useState(false)
  const unique = round.game_type === 'unique_answer'
  const groups = unique ? groupAnswers(round.reveal?.results ?? []) : []
  const pending = groups.filter(g => g.status === 'unknown').flatMap(g => g.normalized)

  return (
    <Screen
      screenKey={`r-${round.id}`}
      footer={
        snap.me.is_host ? (
          <div className="flex flex-col gap-2">
            {error && (
              <p role="alert" className="text-center text-sm text-error">
                {error}
              </p>
            )}
            {pending.length > 0 && (
              <Button block variant="secondary" size="md" disabled={busy}
                onClick={() => run(() => api.reviewAnswers(round.id, pending, 'wrong'))}>
                {pending.length === 1 ? 'اعتبرها غلط' : 'اعتبر الباقي غلط'}
              </Button>
            )}
            <Button block onClick={() => run(() => api.nextRound(snap.room.id))} disabled={busy || pending.length > 0}>
              {busy ? 'لحظة…' : pending.length > 0 ? 'احكم على الإجابات الأول' : isLast ? 'النتائج النهائية' : round.next_is_final ? 'السؤال الأخير 🎲' : 'الجولة التالية'}
            </Button>
          </div>
        ) : (
          <p className="flex min-h-14 items-center justify-center rounded-2xl bg-surface text-ink-soft ring-1 ring-line">
            بانتظار المضيف…
          </p>
        )
      }
    >
      <header className="flex items-center justify-between">
        <span className="text-lg font-bold">
          {round.is_final ? (
            'نتيجة السؤال الأخير 🎲'
          ) : (
            <>
              نتيجة الجولة <span className="num">{round.round_number}</span> من <span className="num">{round.total_rounds}</span>
            </>
          )}
        </span>
        <button type="button" aria-label="الترتيب" aria-expanded={standings} onClick={() => setStandings(!standings)}
          className="grid size-11 place-items-center rounded-full bg-surface aria-expanded:bg-primary">
          <Trophy aria-hidden className="size-5" />
        </button>
      </header>
      {standings && <Leaderboard players={snap.players} meId={snap.me.player_id} />}

      {unique ? (
        <UniqueReveal
          round={round}
          players={snap.players}
          meId={snap.me.player_id}
          animateIn={firstSeen}
          groups={groups}
          busy={busy}
          onReview={snap.me.is_host ? group => run(() => api.reviewAnswers(
            round.id, group.normalized, group.status === 'accepted' ? 'wrong' : 'correct',
          )) : undefined}
        />
      ) : (
        <ClosestReveal round={round} players={snap.players} meId={snap.me.player_id} animateIn={firstSeen} />
      )}

    </Screen>
  )
}
