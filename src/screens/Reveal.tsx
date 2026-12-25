import { SoundButton } from '@/components/RoomSound'
import { Trophy } from 'lucide-react'
import { useState } from 'react'
import { ReactionRoom } from '@/components/AnswerReactions'
import { Leaderboard } from '@/components/Leaderboard'
import { incidentsByPlayer } from '@/lib/incidents'
import { RoundStandings } from '@/components/RoundStandings'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { ClosestReveal } from '@/games/closest/ClosestReveal'
import { UniqueReveal } from '@/games/unique/UniqueReveal'
import { MajorityReveal } from '@/games/majority/MajorityReveal'
import { useAction } from '@/hooks/useAction'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { api } from '@/lib/api'
import type { RoomSnapshot, RoundView } from '@/lib/types'

export function Reveal({ snap, round, refresh }: { snap: RoomSnapshot; round: RoundView; refresh: () => Promise<void> }) {
  const firstSeen = useFirstSeen(`reveal:${round.id}`)
  const { busy, error, run } = useAction(refresh)
  const isLast = round.is_final || (round.round_number >= round.total_rounds && !round.next_is_final)
  const [standings, setStandings] = useState(false)
  const unique = round.game_type === 'unique_answer' || round.game_type === 'common' || round.game_type === 'who_am_i'
  const pending = round.reveal?.results.filter(r => r.status === 'unknown') ?? []
  const majority = round.game_type === 'majority'
  // No host review in امشي مع الأغلبية: the result is a vote count.
  const review = snap.me.is_host && !majority
    ? (playerId: string, correct: boolean) => run(() => api.reviewPlayer(round.id, playerId, correct))
    : undefined
  const showing = round.showing_scores
  const Result = majority ? MajorityReveal : unique ? UniqueReveal : ClosestReveal

  return (
    <Screen
      className={round.is_final ? 'duel' : undefined}
      brand={showing ? 'scores' : 'review'}
      screenKey={`r-${round.id}-${showing}`}
      footer={
        snap.me.is_host ? (
          <div className="flex flex-col gap-2">
            {error && (
              <p role="alert" className="text-center text-sm text-error">
                {error}
              </p>
            )}
            {showing && (
              <Button block variant="ghost" size="sm" disabled={busy}
                onClick={() => run(() => api.setScoreboard(round.id, false))}>نرجع للإجابات</Button>
            )}
            <Button key={showing ? 'advance' : 'show'} block
              onClick={() => run(async () => {
                if (showing) return api.nextRound(snap.room.id)
                // Untouched answers remain wrong unless the host toggles them on.
                if (pending.length) await api.reviewPlayer(round.id, null, false)
                await api.setScoreboard(round.id, true)
              })}
              disabled={busy}>
              {busy ? 'لحظة…' : !showing ? 'شوف الترتيب' : isLast ? 'مين كسب؟' : round.next_is_final ? 'سؤال الحسم 🔥' : 'عاللي بعده'}
            </Button>
          </div>
        ) : (
          <p className="flex min-h-14 items-center justify-center rounded-2xl bg-surface text-ink-soft ring-1 ring-line">
            مستنيين الكبير…
          </p>
        )
      }
    >
      {showing ? (
        <RoundStandings roomId={snap.room.id} key={round.id} players={snap.players} meId={snap.me.player_id} round={round} />
      ) : (
        <>
          <header className="flex items-center justify-between">
            <span className="text-lg font-bold">
              {round.is_final ? (
                'نتيجة سؤال الحسم 🔥'
              ) : (
                <>
                  نتيجة السؤال <span className="num">{round.round_number}</span> من <span className="num">{round.total_rounds}</span>
                </>
              )}
            </span>
            <SoundButton />
            <button type="button" aria-label="الترتيب" aria-expanded={standings} onClick={() => setStandings(!standings)}
              className="grid size-11 place-items-center rounded-xl bg-surface ring-1 ring-control aria-expanded:bg-primary">
              <Trophy aria-hidden className="size-5" />
            </button>
          </header>
          {round.is_final && <p className="duel-caption text-center">يا ترى مين هيلبس؟</p>}
          {standings && <Leaderboard players={snap.players} meId={snap.me.player_id} />}

          <ReactionRoom.Provider value={{ id: round.id, refresh }}>
            <Result key={round.id} round={round} players={snap.players} meId={snap.me.player_id}
              animateIn={firstSeen} busy={busy} onReview={review} flags={incidentsByPlayer(round.incidents)} />
          </ReactionRoom.Provider>
        </>
      )}
    </Screen>
  )
}
