import { motion, useReducedMotion } from 'motion/react'
import { Character } from '@/components/Character'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { useState } from 'react'
import { SoundButton } from '@/components/RoomSound'
import { waitingLine } from '@/lib/banter'
import { ArrowLeft, Check, Loader2, PencilLine, X } from 'lucide-react'
import { Screen } from '@/components/Screen'
import { Timer } from '@/components/Timer'
import { HostAlerts } from '@/components/HostAlerts'
import { useIntegrity } from '@/hooks/useIntegrity'
import { Card } from '@/components/ui/card'
import { ClosestInput } from '@/games/closest/ClosestInput'
import { LiveAnswers } from '@/games/unique/LiveAnswers'
import { UniqueInput } from '@/games/unique/UniqueInput'
import { MajorityInput } from '@/games/majority/MajorityInput'
import { Clues } from '@/games/who/Clues'
import { CommonWords } from '@/games/common/CommonWords'
import { useAnswerSubmission } from '@/hooks/useAnswerSubmission'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/cn'
import type { RoomSnapshot, RoundView } from '@/lib/types'

const DIFFICULTY = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' } as const

type Props = { snap: RoomSnapshot; round: RoundView; refresh: () => Promise<void> }

export function Question(props: Props) {
  // Reset drafts and the scroll position of the picks for each new round.
  return <RoundQuestion key={props.round.id} {...props} />
}

function RoundQuestion({ snap, round, refresh }: Props) {
  const remaining = useCountdown(round.deadline_at)
  const totalMs = Date.parse(round.deadline_at) - Date.parse(round.started_at)
  const flip = useFirstSeen(round.is_final ? 'flip:' + round.id : null)
  const locked = remaining <= 0
  const numeric = round.game_type === 'closest'
  const majority = round.game_type === 'majority'
  const who = round.game_type === 'who_am_i'
  const [opening, setOpening] = useState(false)
  const common = round.game_type === 'common'
  const showLive = round.my_submission !== null
  const values = Array.from({ length: snap.room.settings.rounds }, (_, i) => i + 1)
  const lowest = values.find(value => !round.my_used_picks.includes(value))
  const { answer, setAnswer, needsPick, pick, setPick, submit, status, message, autoSent } = useAnswerSubmission(
    round, lowest, snap.me.player_id, snap.room.settings.submit_grace_ms, () => void refresh(),
  )
  const reduce = useReducedMotion()
  const [canStamp] = useState(status !== 'confirmed')
  const waiting = round.my_submission && round.submitted_count < round.eligible_count
    ? waitingLine(round, snap.players, snap.room.id) : ''
  const editable = status === 'editing' && !locked
  const reportPaste = useIntegrity(round.id, round.i_am_eligible && editable && !round.my_submission)
  const canSend = !opening && editable && (!needsPick || pick !== null) && !!answer.trim()
  const showPicks = round.i_am_eligible && !showLive && needsPick && status === 'editing'
  const label = status === 'confirmed' ? 'قشطة، وصلت! ✓'
    : status === 'pending' ? 'بنبعت…'
    : status === 'rejected' ? 'إجابتك متقبلتش'
    : locked ? 'الوقت خلص!' : majority ? 'ثبّت اختياري' : 'ابعت'

  return (
    <Screen brand="question" screenKey={`q-${round.id}`} className={round.is_final ? cn('duel', who && 'who-final question-layout', flip && 'deal', remaining > 0 && remaining <= 5000 && 'pulse') : (who || showPicks) ? 'question-layout' : undefined}>
      {who && !showLive && <div className="who-brand" aria-hidden="true">
        <span>؟</span><strong>أنا مين؟</strong>
      </div>}
      <Card className={cn('flex flex-col gap-3 p-4', who && !showLive ? 'who-card min-h-0' : 'shrink-0')}>
        {(numeric || majority || common || who) && !round.is_final && (
          <header className="flex flex-wrap items-center justify-between gap-1 text-xs text-ink-soft">
            <span className="font-bold">السؤال {round.round_number} من {round.total_rounds}{!who && ' · ' + DIFFICULTY[round.question.difficulty]}</span>
            <span aria-live="polite">جاوبوا <bdi dir="ltr" className="num">{round.submitted_count}/{round.eligible_count}</bdi></span>
          </header>
        )}
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 self-center">
            {round.is_final && <span className="text-sm font-semibold text-ink-soft">سؤال الحسم 🔥 </span>}
            {/* طلّع المشترك shows only the words; the sentence stays for screen readers. */}
            <h1 className={who ? 'question-prompt inline-block rounded-full bg-[#95d7ff] px-4 py-1.5 text-base font-bold' : common ? 'sr-only' : 'question-prompt text-lg leading-6 [@media(min-height:501px)]:text-xl [@media(min-height:501px)]:leading-7 font-bold wrap-anywhere'}>{round.question.prompt}</h1>
            {common && <CommonWords words={round.question.options ?? []} />}
          </div>
          <SoundButton><Timer remainingMs={remaining} totalMs={totalMs} /></SoundButton>
        </div>
        {who && round.i_am_eligible && <Clues round={round} refresh={refresh} editable={editable && round.i_am_eligible && !showLive} setOpening={setOpening} />}
        {round.i_am_eligible && !showLive && (
          <form className={who ? 'who-answer' : undefined} onPaste={reportPaste} onSubmit={event => {
            event.preventDefault()
            if (canSend) void submit()
          }}>
            {who && <label htmlFor="answer" className="mb-2 flex items-center gap-1.5 font-bold">
              <PencilLine aria-hidden className="size-4" />إجابتك
            </label>}
            {majority ? (
              <div className="flex flex-col gap-3">
                <MajorityInput options={round.question.options ?? []} value={answer} onChange={setAnswer} editable={editable} />
                <button
                  type="submit"
                  disabled={!canSend}
                  className={cn('flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-ink',
                    status === 'confirmed' ? 'bg-success text-white' : !canSend && 'bg-line text-ink-soft')}
                >
                  {status === 'pending' && <Loader2 aria-hidden className="size-5 animate-spin motion-reduce:animate-none" />}
                  {label}
                </button>
              </div>
            ) : (
              <div className={who ? 'flex items-stretch gap-2' : 'flex items-center gap-2 answer-box rounded-xl bg-bg p-1.5 ps-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-ink'}>
                {numeric ? (
                  <ClosestInput value={answer} onChange={setAnswer} editable={editable} unit={round.question.unit} />
                ) : (
                  <UniqueInput autoFocus={!who} placeholder={who ? 'اكتب اسم الشخصية' : undefined} value={answer} onChange={setAnswer} editable={editable} />
                )}
                <button
                  type="submit"
                  aria-label={label}
                  disabled={!canSend}
                  className={cn(who ? 'flex min-h-12 shrink-0 items-center justify-center gap-1 rounded-xl bg-primary px-3 text-sm font-bold text-ink' : 'grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-ink',
                    status === 'confirmed' ? 'bg-success' : !canSend && 'bg-line text-ink-soft')}
                >
                  {status === 'confirmed' ? <Check className={canStamp ? 'receipt-tick' : ''} aria-hidden /> : status === 'pending'
                    ? <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" />
                    : who ? <>ابعت<ArrowLeft aria-hidden className="size-5" /></> : <ArrowLeft aria-hidden />}
                </button>
              </div>
            )}
            <p role="status" className={cn('mt-2 text-center text-sm text-ink-soft empty:hidden', canStamp && status === 'confirmed' && 'receipt-stamp')}>
              {message ?? (status === 'confirmed' ? (
                <span className="inline-flex flex-wrap items-center justify-center gap-1">
                  <span className="w-7"><Character id="cream" play={canStamp} /></span>
                  <span>{[autoSent ? 'الوقت خلص، فبعتنا اللي كتبته' : 'قشطة، وصلت!', waiting].filter(Boolean).join(' · ')}</span>
                  {pick != null && <span>· لعبت على <bdi className="inline-block rounded-lg bg-ink px-2 py-0.5 text-white">{pick}</bdi></span>}
                </span>
              ) : locked && status === 'editing' ? 'الوقت خلص قبل ما تبعت' : status !== 'editing' ? label : '')}
            </p>
          </form>
        )}
      </Card>

      {showPicks && (
        <Card className="min-h-20 overflow-y-auto overscroll-contain scroll-py-1 px-2 py-1.5">
          <fieldset disabled={locked} className="min-w-0 px-1 py-0.5">
            <legend className="sr-only">هتلعب على كام؟ لو مجاوبتش هنستخدم {lowest}</legend>
            <div dir="ltr" className="grid justify-items-center gap-x-2 gap-y-1" style={{ gridTemplateColumns: `repeat(${Math.min(values.length, 5)}, minmax(0, 1fr))` }}>
              {values.map(value => {
                const used = round.my_used_picks.includes(value)
                const won = used ? round.my_pick_wins?.[value] : undefined
                const outcome = won === true ? '، كسبت' : won === false ? '، خسرت' : ''
                return (
                  <button
                    type="button"
                    key={value}
                    disabled={used}
                    aria-label={`قيمة ${value}${used ? '، مستخدمة' + outcome : ''}`}
                    aria-pressed={pick === value}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => setPick(value)}
                    className={cn(
                      'num relative aspect-square w-full max-w-14 min-w-11 rounded-xl border-2 text-lg font-bold disabled:opacity-100',
                      won === true ? 'pick-win'
                        : won === false ? 'pick-loss'
                        : used ? 'border-line bg-line text-ink-soft'
                        : 'border-(--control-border) bg-surface aria-pressed:border-ink aria-pressed:text-white',
                    )}
                  >
                    {pick === value && <motion.span aria-hidden layoutId={reduce ? undefined : 'chip-' + round.id}
                      className="absolute inset-0 rounded-[10px] bg-ink" transition={{ type: 'spring', stiffness: 650, damping: 36 }} />}
                    <span className="relative">{value}</span>
                    {won !== undefined && (
                      <span aria-hidden className="absolute -end-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full bg-current">
                        {won ? <Check className="size-3 text-white" strokeWidth={3} /> : <X className="size-3 text-white" strokeWidth={3} />}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </fieldset>
        </Card>
      )}

      {snap.me.is_host && <HostAlerts incidents={round.incidents} players={snap.players} />}
      {showLive && who && <Card className="text-center"><Check className="mx-auto mb-2 text-success" aria-hidden />إجابتك اتثبّتت<p className="font-bold wrap-anywhere">{round.my_submission?.answer}</p><p className="text-sm text-ink-soft">{waiting}</p></Card>}
      {showLive && !who && <LiveAnswers stamp={canStamp} waiting={waiting} round={round} players={snap.players} meId={snap.me.player_id} refresh={refresh} />}
      {!round.i_am_eligible && (
        <Card className="text-center text-ink-soft">دخلت في نص السؤال. هتلعب من السؤال الجاي.</Card>
      )}
    </Screen>
  )
}
