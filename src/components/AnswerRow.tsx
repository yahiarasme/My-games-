import { useLayoutEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { motion } from 'motion/react'
import { AnswerReactions } from './AnswerReactions'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { cn } from '@/lib/cn'
import { incidentText } from '@/lib/incidents'
import type { AnswerReaction, Incident, PlayerView, RevealResult } from '@/lib/types'

export function AnswerRow({ player, mine, answer, result, reactions, index, animateIn, onReview, busy, flags, note }: {
  player: PlayerView
  mine: boolean
  answer: string | null
  result?: RevealResult
  /** live answers on the waiting screen: reactable before the reveal */
  reactions?: AnswerReaction[]
  index: number
  animateIn: boolean
  onReview?: (playerId: string, correct: boolean) => void
  busy?: boolean
  /** host only: advisory screen-exit and paste signals */
  flags?: Incident[]
  /** a short playful tag under the name (cosmetic) */
  note?: string
}) {
  const pending = result?.status === 'unknown'
  const accepted = result?.status === 'accepted'
  const duplicate = accepted && (result.same_count ?? 0) > 1
  const [collision] = useState(animateIn && duplicate)
  const badge = useRef<HTMLSpanElement>(null)
  const previous = useRef({ state: '', color: '' })
  const correct = result?.status == null ? (result?.points ?? 0) > 0 : accepted && !duplicate
  const verdict = pending ? 'مستني الحكم' : duplicate ? 'اتقفشت!' : accepted ? 'صح' : result?.status === 'rejected' ? 'غلط' : ''
  const points = result?.points ?? 0
  // Regular rounds display the pick. Only the color follows the current award.
  const pick = result?.point_pick
  const scoreLabel = pick != null && points === 0
    ? `القيمة ${pick}، ${pending ? 'مستني الحكم' : 'المكسب صفر'}`
    : pending ? 'مستني الحكم' : `${points} نقطة`
  const state = pending ? 'pending' : correct ? 'right' : 'wrong'
  useLayoutEffect(() => {
    const el = badge.current
    if (!el) return
    const old = previous.current
    if (old.state === state) return
    el.getAnimations?.().forEach(animation => animation.cancel())
    previous.current = { state, color: getComputedStyle(el).backgroundColor }
    if (old.state && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.animate?.([
        { transform: 'rotateY(0)', backgroundColor: old.color },
        { transform: 'rotateY(90deg)', backgroundColor: old.color, offset: .49 },
        { transform: 'rotateY(-90deg)', backgroundColor: previous.current.color, offset: .5 },
        { transform: 'rotateY(0)', backgroundColor: previous.current.color },
      ], { duration: 330, easing: 'ease-in-out' })
    }
  }, [state])
  const score = result && (
    <span
      ref={badge}
      data-payout={result.stake != null && animateIn ? points : undefined}
      dir="ltr"
      aria-label={scoreLabel}
      className={cn('num grid size-9 place-items-center rounded-full text-sm font-bold',
        pending && pick == null ? 'bg-reward/40 text-ink' : points > 0 ? 'bg-success text-white'
          : points < 0 || pick != null ? 'bg-error text-white' : 'bg-line text-ink-soft')}
    >
      {result.stake != null && animateIn && <span aria-hidden className="stake-back">{result.stake}</span>}
      {pick ?? (pending ? '…' : result.stake != null && points > 0 ? `+${points}` : points)}
    </span>
  )

  return (
    <motion.li
      initial={animateIn ? { opacity: 0, y: 6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.35), duration: 0.18 }}
      aria-current={mine ? 'true' : undefined}
      className={cn('relative flex min-h-16 items-center gap-2 px-3 py-2', mine && 'bg-mine')}
    >
      <div className="min-w-0 flex-1">
        <div className="flex min-h-11 items-center gap-2">
          <PlayerAvatar avatar={player.avatar} seed={player.id} size="sm" className="border border-black/15" />
          <bdi className="max-w-[38%] truncate text-sm font-semibold" title={player.display_name}>{player.display_name}</bdi>
          <div className={cn('relative min-w-0 flex-1 text-end text-base font-bold wrap-anywhere', collision && duplicate && 'clash')}>
            {collision && duplicate && <span aria-hidden className="clash-flash">💥</span>}
            <bdi className={cn(answer === null && 'text-sm font-normal text-ink-soft', result?.status === 'rejected' && 'text-error line-through')}>
              {answer ?? 'مجاوبش'}
            </bdi>
            {result?.clues_used && answer && <span className="block text-xs font-medium text-ink-soft">{['', 'من أول تلميح', 'من تاني تلميح', 'من تالت تلميح'][result.clues_used]}</span>}
            {verdict && <span className={duplicate && mine ? 'block text-xs font-semibold text-error' : 'sr-only'}>{verdict}</span>}
          </div>
        </div>
        {note && <p className="ms-11 text-xs font-bold text-ink-soft">{note}</p>}
        {flags?.length ? (
          <p className="ms-10 text-xs font-semibold text-ink-soft">
            ⚠️ {flags.map(f => incidentText(f.kind, f.count)).join('، ')}
          </p>
        ) : null}
        {(result || reactions) && answer !== null && (
          <AnswerReactions target={player.id} name={player.display_name} mine={mine} reactions={result?.reactions ?? reactions} />
        )}
      </div>
      {onReview && answer !== null ? (
        <button
          type="button"
          disabled={busy}
          aria-label={`تعديل حكم ${player.display_name}، ${answer}، ${verdict}، ${scoreLabel}، ${correct ? 'اعتبرها غلط' : 'اعتبرها صح'}`}
          aria-pressed={pending ? 'mixed' : correct}
          onClick={() => onReview(player.id, !correct)}
          className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-60"
        >
          {score}
          <Pencil aria-hidden className="absolute end-0 bottom-0 size-4 rounded-full bg-surface p-0.5 text-ink shadow-sm" />
        </button>
      ) : score}
    </motion.li>
  )
}
