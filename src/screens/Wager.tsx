import { useFirstSeen } from '@/hooks/useFirstSeen'
import { SoundButton } from '@/components/RoomSound'
import { Screen } from '@/components/Screen'
import { Timer } from '@/components/Timer'
import { Card } from '@/components/ui/card'
import { useAction } from '@/hooks/useAction'
import { useCountdown } from '@/hooks/useCountdown'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { Difficulty, RoomSnapshot, WagerView } from '@/lib/types'

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' }
const WAGER_SECONDS = 20

/** The final question, before the leaderboard: players vote on its difficulty, then stake 20 or 0. */
export function Wager({ snap, wager, refresh }: { snap: RoomSnapshot; wager: WagerView; refresh: () => Promise<void> }) {
  const remaining = useCountdown(wager.deadline_at)
  const { busy, error, run } = useAction(refresh)
  const roomId = snap.room.id
  const total = (snap.room.settings.wager_seconds ?? WAGER_SECONDS) * 1000
  const voting = wager.stage === 'vote'
  const intro = useFirstSeen(voting ? 'decider:' + roomId + ':' + snap.room.session_number : null)
  const closed = remaining <= 0

  return (
    <Screen brand="wager" screenKey={`wager-${wager.stage}`}>
      <header className="flex items-center gap-5 pt-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 aria-label="سؤال الحسم 🔥" className={cn('text-lg font-bold', voting && intro && 'decider-title')}>سؤال الحسم 🔥</h1>
          {voting && intro && <div aria-hidden className="decider-shade" />}
          <h2 className="text-sm font-semibold text-ink-soft">
            {voting ? 'هتصعّبها قد إيه؟' : wager.difficulty && DIFFICULTY_LABEL[wager.difficulty]}
          </h2>
        </div>
        <SoundButton />
        <Timer remainingMs={remaining} totalMs={total} />
      </header>

      {error && (
        <p role="alert" className="text-center text-sm text-error">
          {error}
        </p>
      )}

      {!wager.i_am_eligible ? (
        <Card className="text-center text-ink-soft">لحقت سؤال الحسم! اتفرّج معانا وهتلعب الجيم الجاي.</Card>
      ) : voting ? (
        <fieldset disabled={busy || closed} className="flex flex-col gap-3">
          <legend className="sr-only">صعوبة سؤال الحسم</legend>
          {wager.available.map((d) => (
            <ChoiceButton
              key={d}
              pressed={wager.my_vote === d}
              onClick={() => run(() => api.voteFinalDifficulty(roomId, d))}
              title={DIFFICULTY_LABEL[d]}
            />
          ))}
        </fieldset>
      ) : (
        <fieldset disabled={busy || closed} className="flex flex-col gap-3">
          <legend className="mb-2 text-lg font-bold">هتغامر؟</legend>
          <ChoiceButton
            pressed={wager.my_stake === 20}
            onClick={() => run(() => api.setFinalStake(roomId, 20))}
            title="داخل بتقلي · ٢٠ نقطة"
          />
          <ChoiceButton
            pressed={wager.my_stake === 0}
            onClick={() => run(() => api.setFinalStake(roomId, 0))}
            title="في السليم · ٠ نقطة"
          />
        </fieldset>
      )}
    </Screen>
  )
}

function ChoiceButton({ title, pressed, onClick }: { title: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex min-h-16 w-full items-center justify-center rounded-2xl bg-surface px-4 py-3 text-center ring-1 ring-control transition-colors',
        'aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:bg-ink aria-pressed:text-bg disabled:opacity-60',
      )}
    >
      <span className="text-xl font-bold">{title}</span>
    </button>
  )
}
