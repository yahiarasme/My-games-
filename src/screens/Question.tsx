import { motion } from 'motion/react'
import { Screen } from '@/components/Screen'
import { Timer } from '@/components/Timer'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ClosestInput } from '@/games/closest/ClosestInput'
import { useAnswerSubmission } from '@/hooks/useAnswerSubmission'
import { useCountdown } from '@/hooks/useCountdown'
import type { RoomSnapshot, RoundView } from '@/lib/types'

const DIFFICULTY = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' } as const

export function Question({ snap, round, refresh }: { snap: RoomSnapshot; round: RoundView; refresh: () => Promise<void> }) {
  const remaining = useCountdown(round.deadline_at)
  const totalMs = Date.parse(round.deadline_at) - Date.parse(round.started_at)
  const locked = remaining <= 0

  return (
    <Screen
      screenKey={`q-${round.id}`}
      footer={
        round.i_am_eligible ? (
          <AnswerFooter key={round.id} snap={snap} round={round} locked={locked} refresh={refresh} />
        ) : undefined
      }
    >
      <header className="flex items-center gap-5 pt-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-lg font-bold">
            الجولة <span className="num">{round.round_number}</span> من <span className="num">{round.total_rounds}</span>
          </span>
          <p className="flex items-center gap-2 text-sm text-ink-soft" aria-live="polite" aria-atomic="true">
            <span>أرسلوا إجاباتهم</span>
            <span dir="ltr" className="num font-semibold text-ink">
              {round.submitted_count}/{round.eligible_count}
            </span>
          </p>
        </div>
        <Timer remainingMs={remaining} totalMs={totalMs} />
      </header>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        <Card className="flex flex-col gap-3">
          <div className="flex gap-2 text-xs">
            <span className="rounded-full bg-bg px-2.5 py-1 ring-1 ring-line">{DIFFICULTY[round.question.difficulty]}</span>
          </div>
          <h1 className="text-2xl leading-relaxed font-bold">{round.question.prompt}</h1>
        </Card>
      </motion.div>

      {!round.i_am_eligible && (
        <Card className="text-center text-ink-soft">انضممت أثناء هذه الجولة. شاهد الآن، وستلعب من الجولة القادمة.</Card>
      )}
    </Screen>
  )
}

function AnswerFooter({
  snap,
  round,
  locked,
  refresh,
}: {
  snap: RoomSnapshot
  round: RoundView
  locked: boolean
  refresh: () => Promise<void>
}) {
  const lowest = Array.from({ length: snap.room.settings.rounds }, (_, i) => i + 1)
    .find(value => !round.my_used_picks.includes(value))
  const { answer, setAnswer, pick, setPick, submit, status, message } = useAnswerSubmission(
    round,
    lowest,
    snap.me.player_id,
    snap.room.settings.submit_grace_ms,
    () => void refresh(),
  )

  const label =
    status === 'confirmed'
      ? 'وصلت إجابتك ✓'
      : status === 'pending'
        ? 'جارٍ الإرسال…'
        : status === 'rejected'
          ? 'لم تُقبل الإجابة'
          : locked
            ? 'انتهى الوقت'
            : 'أرسل الإجابة'

  return (
    <div className="flex flex-col gap-3">
      <ClosestInput
        value={answer}
        onChange={setAnswer}
        onSubmit={submit}
        status={status}
        locked={locked}
        unit={round.question.unit}
      />
      {status === 'editing' ? (
        <fieldset disabled={locked}>
          <legend className="mb-2 text-sm font-medium">
            اختر نقاطك <span className="text-xs text-ink-soft">· بدون إجابة تُستخدم {lowest}</span>
          </legend>
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(snap.room.settings.rounds, 5)}, 1fr)` }}>
            {Array.from({ length: snap.room.settings.rounds }, (_, i) => {
              const value = i + 1
              const used = round.my_used_picks.includes(value)
              return (
                <button
                  type="button"
                  key={value}
                  disabled={used}
                  aria-label={`قيمة ${value}${used ? '، مستخدمة' : ''}`}
                  aria-pressed={pick === value}
                  onClick={() => setPick(value)}
                  className="num min-h-11 rounded-2xl bg-surface font-bold ring-1 ring-line aria-pressed:bg-ink aria-pressed:text-bg disabled:bg-line disabled:text-ink-soft disabled:line-through"
                >
                  {value}
                </button>
              )
            })}
          </div>
        </fieldset>
      ) : pick !== null && (
        <p className="text-center text-sm">قيمة إجابتك <strong className="num">{pick}</strong></p>
      )}
      <p className="empty:hidden min-h-5 text-center text-sm text-ink-soft" role="status" aria-live="polite">
        {message ?? (status === 'confirmed' ? 'بانتظار باقي اللاعبين…' : locked && status === 'editing' ? 'انتهى الوقت قبل الإرسال' : '')}
      </p>
      <Button
        block
        variant={status === 'confirmed' ? 'secondary' : 'primary'}
        onClick={submit}
        disabled={status !== 'editing' || locked || pick === null || !answer.trim()}
      >
        {label}
      </Button>
    </div>
  )
}
