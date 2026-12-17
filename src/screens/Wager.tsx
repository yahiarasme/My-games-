import { Screen } from '@/components/Screen'
import { Timer } from '@/components/Timer'
import { Card } from '@/components/ui/card'
import { useAction } from '@/hooks/useAction'
import { useCountdown } from '@/hooks/useCountdown'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { Difficulty, RoomSnapshot, WagerView } from '@/lib/types'

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' }
const ANSWER_RANGE: Record<Difficulty, string> = {
  easy: '١٦ إجابة أو أكتر',
  medium: 'من ٧ لـ ١٥ إجابة',
  hard: 'من ٣ لـ ٧ إجابات',
}
const WAGER_SECONDS = 20

/** The final question, before the leaderboard: players vote on its difficulty, then stake 20 or 0. */
export function Wager({ snap, wager, refresh }: { snap: RoomSnapshot; wager: WagerView; refresh: () => Promise<void> }) {
  const remaining = useCountdown(wager.deadline_at)
  const { busy, error, run } = useAction(refresh)
  const roomId = snap.room.id
  const total = (snap.room.settings.wager_seconds ?? WAGER_SECONDS) * 1000
  const voting = wager.stage === 'vote'
  const closed = remaining <= 0

  return (
    <Screen screenKey={`wager-${wager.stage}`}>
      <header className="flex items-center gap-5 pt-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-lg font-bold">السؤال الأخير 🎲</span>
          <p className="text-sm text-ink-soft">
            {voting ? 'اختاروا صعوبة السؤال. الأغلبية تكسب.' : 'اختر رهانك قبل ما تشوف السؤال.'}
          </p>
        </div>
        <Timer remainingMs={remaining} totalMs={total} />
      </header>

      <p className="text-sm text-ink-soft" aria-live="polite">
        {voting ? 'صوّتوا' : 'اختاروا الرهان'}: <span className="num font-semibold text-ink">{wager.done_count}/{wager.eligible_count}</span>
      </p>

      {error && (
        <p role="alert" className="text-center text-sm text-error">
          {error}
        </p>
      )}

      {!wager.i_am_eligible ? (
        <Card className="text-center text-ink-soft">انضممت أثناء اللعبة. شاهد السؤال الأخير، وتقدر تلعب في اللعبة الجاية.</Card>
      ) : voting ? (
        <fieldset disabled={busy || closed} className="flex flex-col gap-3">
          <legend className="sr-only">صعوبة السؤال الأخير</legend>
          {wager.available.map((d) => (
            <ChoiceButton
              key={d}
              pressed={wager.my_vote === d}
              onClick={() => run(() => api.voteFinalDifficulty(roomId, d))}
              title={DIFFICULTY_LABEL[d]}
              hint={ANSWER_RANGE[d]}
            />
          ))}
          {wager.my_vote && <p className="text-center text-sm text-ink-soft">وصل صوتك. تقدر تغيّره لحد ما الوقت يخلص.</p>}
        </fieldset>
      ) : (
        <>
          <Card className="flex flex-col items-center gap-1 text-center">
            <p className="text-sm text-ink-soft">الصعوبة اللي اتحددت</p>
            <p className="text-3xl font-bold">{wager.difficulty ? DIFFICULTY_LABEL[wager.difficulty] : ''}</p>
            {wager.votes && (
              <p className="text-sm text-ink-soft">
                {wager.available.map((d) => `${DIFFICULTY_LABEL[d]} ${wager.votes?.[d] ?? 0}`).join(' · ')}
              </p>
            )}
          </Card>
          <fieldset disabled={busy || closed} className="flex flex-col gap-3">
            <legend className="sr-only">رهانك</legend>
            <ChoiceButton
              pressed={wager.my_stake === 20}
              onClick={() => run(() => api.setFinalStake(roomId, 20))}
              title="ارهن بـ ٢٠ نقطة"
              hint="إجابة صح محدش قالها غيرك: +٢٠. غير كده: −٢٠."
            />
            <ChoiceButton
              pressed={wager.my_stake === 0}
              onClick={() => run(() => api.setFinalStake(roomId, 0))}
              title="٠ — العب عشان توقّع غيرك"
              hint="نقطك ما بتتغيرش. إجابتك ممكن تكرر إجابة غيرك وتضيّع عليه."
            />
            <p className="text-center text-sm text-ink-soft">
              {wager.my_stake === null ? 'لو ما اخترتش، رهانك ٠.' : 'رهانك سرّي لحد ما تظهر النتيجة.'}
            </p>
          </fieldset>
        </>
      )}
    </Screen>
  )
}

function ChoiceButton({ title, hint, pressed, onClick }: { title: string; hint?: string; pressed: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex min-h-16 w-full flex-col items-center justify-center gap-0.5 rounded-2xl bg-surface px-4 py-3 text-center ring-1 ring-line transition-colors',
        'aria-pressed:bg-ink aria-pressed:text-bg disabled:opacity-60',
      )}
    >
      <span className="text-xl font-bold">{title}</span>
      {hint && <span className="text-sm opacity-80">{hint}</span>}
    </button>
  )
}
