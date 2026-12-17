import { Pencil } from 'lucide-react'
import { motion } from 'motion/react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cn } from '@/lib/cn'
import type { PlayerView, RevealResult } from '@/lib/types'

export function AnswerRow({ player, mine, answer, result, index, animateIn, onReview, busy }: {
  player: PlayerView
  mine: boolean
  answer: string | null
  result?: RevealResult
  index: number
  animateIn: boolean
  onReview?: () => void
  busy?: boolean
}) {
  const pending = result?.status === 'unknown'
  const accepted = result?.status === 'accepted'
  const duplicate = accepted && (result.same_count ?? 0) > 1
  const verdict = pending ? 'بانتظار الحكم' : duplicate ? 'مكررة' : accepted ? 'صح' : result?.status === 'rejected' ? 'غلط' : ''
  const points = result?.points ?? 0
  // Show the value spent on a loss without changing the points used for ranking.
  const lostPick = !pending && points === 0 && result?.stake == null ? result?.point_pick : null
  const scoreLabel = pending ? 'بانتظار الحكم' : lostPick != null ? `القيمة ${lostPick}، المكسب صفر` : `${points} نقطة`
  const score = result && (
    <span
      dir="ltr"
      aria-label={scoreLabel}
      className={cn('num grid size-9 place-items-center rounded-full text-sm font-bold',
        pending ? 'bg-reward/40 text-ink' : points > 0 ? 'bg-[#227749] text-white'
          : points < 0 || lostPick != null ? 'bg-[#ba3636] text-white' : 'bg-line text-ink-soft')}
    >
      {pending ? '…' : result.stake != null && points > 0 ? `+${points}` : lostPick ?? points}
    </span>
  )

  return (
    <motion.li
      initial={animateIn ? { opacity: 0, y: 6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.35), duration: 0.18 }}
      aria-current={mine ? 'true' : undefined}
      className={cn('flex min-h-16 items-center gap-2 px-3 py-2', mine && 'bg-primary/15')}
    >
      <PlayerAvatar avatar={player.avatar} seed={player.id} size="sm" />
      <bdi className="min-w-0 flex-1 truncate text-sm font-semibold" title={player.display_name}>{player.display_name}</bdi>
      <div className="min-w-0 flex-[1.35] text-end text-base font-bold wrap-anywhere">
        <bdi className={cn(answer === null && 'text-sm font-normal text-ink-soft', result?.status === 'rejected' && 'text-[#b22d2d] line-through')}>
          {answer ?? 'لم يُجب'}
        </bdi>
        {verdict && <span className="sr-only">{verdict}</span>}
      </div>
      {onReview ? (
        <button
          type="button"
          disabled={busy}
          aria-label={`تعديل حكم ${player.display_name}، ${answer}، ${verdict}، ${scoreLabel}، ${pending ? 'اعتبرها صح' : accepted ? 'اعتبرها غلط' : 'اعتبرها صح'}`}
          aria-pressed={pending ? 'mixed' : accepted}
          onClick={onReview}
          className="relative grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-60"
        >
          {score}
          <Pencil aria-hidden className="absolute end-0 bottom-0 size-4 rounded-full bg-surface p-0.5 text-ink shadow-sm" />
        </button>
      ) : score}
    </motion.li>
  )
}
