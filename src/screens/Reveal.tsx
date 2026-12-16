import { Leaderboard } from '@/components/Leaderboard'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { ClosestReveal } from '@/games/closest/ClosestReveal'
import { useAction } from '@/hooks/useAction'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { api } from '@/lib/api'
import type { RoomSnapshot, RoundView } from '@/lib/types'

export function Reveal({ snap, round, refresh }: { snap: RoomSnapshot; round: RoundView; refresh: () => Promise<void> }) {
  const firstSeen = useFirstSeen(`reveal:${round.id}`)
  const { busy, error, run } = useAction(refresh)
  const isLast = round.round_number >= round.total_rounds
  const gained = Object.fromEntries((round.reveal?.results ?? []).map((r) => [r.player_id, r.points]))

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
            <Button block onClick={() => run(() => api.nextRound(snap.room.id))} disabled={busy}>
              {busy ? 'لحظة…' : isLast ? 'النتائج النهائية' : 'الجولة التالية'}
            </Button>
          </div>
        ) : (
          <p className="flex min-h-14 items-center justify-center rounded-2xl bg-surface text-ink-soft ring-1 ring-line">
            بانتظار المضيف…
          </p>
        )
      }
    >
      <header className="pt-2">
        <span className="text-lg font-bold">
          نتيجة الجولة <span className="num">{round.round_number}</span> من <span className="num">{round.total_rounds}</span>
        </span>
      </header>

      <ClosestReveal round={round} players={snap.players} meId={snap.me.player_id} animateIn={firstSeen} />

      <section className="flex flex-col gap-2">
        <h2 className="font-bold">الترتيب</h2>
        <Leaderboard players={snap.players} meId={snap.me.player_id} gained={gained} animateScores={firstSeen} />
      </section>
    </Screen>
  )
}
