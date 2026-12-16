import { Check, Clock, RotateCcw, X } from 'lucide-react'
import { motion } from 'motion/react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Card } from '@/components/ui/card'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { PlayerView, ReviewVerdict, RoundView } from '@/lib/types'
import { groupAnswers, unclaimedAnswers, type AnswerGroup } from './groups'

export function UniqueReveal({
  round,
  players,
  meId,
  isHost,
  animateIn,
  refresh,
}: {
  round: RoundView
  players: PlayerView[]
  meId: string
  isHost: boolean
  animateIn: boolean
  refresh: () => Promise<void>
}) {
  const { busy, error, run } = useAction(refresh)
  const reveal = round.reveal
  if (!reveal) return null
  const byId = new Map(players.map((p) => [p.id, p]))
  const groups = groupAnswers(reveal.results)
  const accepted = reveal.accepted_answers ?? []
  const unclaimed = unclaimedAnswers(accepted, groups)
  const silent = reveal.results.filter((r) => r.answer === null)
  const pending = groups.filter((g) => g.status === 'unknown').length
  const mine = reveal.results.find((r) => r.player_id === meId)

  let headline: string
  if (!mine) headline = 'تشاهد هذه الجولة. ستلعب من الجولة القادمة.'
  else if (mine.answer === null) headline = 'ما وصلتش إجابتك في الجولة دي.'
  else if (mine.status === 'unknown') headline = 'إجابتك مستنية حكم المضيف ⏳'
  else if (mine.status === 'rejected') headline = mine.source === 'host' ? 'المضيف اعتبر إجابتك غلط' : 'إجابتك غلط'
  else if (mine.points > 0) headline = 'إجابة صح ومحدش قالها غيرك! 🦄'
  else headline = `صح، بس ${(mine.same_count ?? 2) - 1 === 1 ? 'فيه حد تاني قالها' : `قالها ${(mine.same_count ?? 2) - 1} غيرك`} 😅`

  const review = (g: AnswerGroup, verdict: ReviewVerdict, sameAs: string | null = null) =>
    run(() => api.reviewAnswers(round.id, g.normalized, verdict, sameAs))

  return (
    <div className="flex flex-col gap-4">
      <Card
        className="flex flex-col items-center gap-2 text-center"
        style={{ backgroundColor: 'color-mix(in oklab, var(--color-purple) 14%, white)' }}
      >
        <p className="text-lg font-bold">{round.question.prompt}</p>
      </Card>

      <p className="text-center text-lg font-semibold" role="status">
        {headline}
      </p>

      {isHost && pending > 0 && (
        <p className="rounded-2xl bg-reward/25 px-4 py-3 text-sm ring-1 ring-reward" role="note">
          فيه <span className="num font-bold">{pending}</span> {pending === 1 ? 'إجابة' : 'إجابات'} مش في قائمة
          الإجابات. احكم عليها بـ ✓ أو ✗. وتقدر تغيّر حكم أي إجابة تانية كمان.
        </p>
      )}
      {error && (
        <p role="alert" className="text-center text-sm text-error">
          {error}
        </p>
      )}

      <ol className="flex flex-col gap-2" aria-label="إجابات اللاعبين">
        {groups.map((g, i) => (
          <motion.li
            key={g.key}
            initial={animateIn ? { opacity: 0, y: 10 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: animateIn ? Math.min(i * 0.06, 0.6) : 0, duration: 0.25 }}
            className={cn(
              'flex flex-col gap-2 rounded-2xl px-3 py-2.5 ring-1',
              g.status === 'accepted' && g.points > 0 && 'bg-success/15 ring-success',
              g.status === 'accepted' && g.points === 0 && 'bg-surface ring-line',
              g.status === 'rejected' && 'bg-error/10 ring-error/40',
              g.status === 'unknown' && 'bg-reward/15 ring-2 ring-reward',
              g.playerIds.includes(meId) && 'ring-2',
            )}
          >
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold break-words">{g.answers.join(' / ')}</p>
                {g.canonical && !g.answers.includes(g.canonical) && (
                  <p className="text-xs text-ink-soft">اتحسبت: {g.canonical}</p>
                )}
              </div>
              <StatusBadge group={g} />
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {g.playerIds.map((id) => {
                const p = byId.get(id)
                if (!p) return null
                return (
                  <span key={id} className="flex items-center gap-1.5 text-sm">
                    <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" />
                    <span className={cn('truncate', id === meId && 'font-bold')}>{p.display_name}</span>
                  </span>
                )
              })}
            </div>
            {isHost && <HostControls group={g} accepted={accepted} busy={busy} onReview={review} />}
          </motion.li>
        ))}
      </ol>

      {silent.length > 0 && (
        <p className="text-sm text-ink-soft">
          ما جاوبوش: {silent.map((r) => byId.get(r.player_id)?.display_name).filter(Boolean).join('، ')}
        </p>
      )}

      {unclaimed.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-ink-soft">إجابات صح محدش قالها</h2>
          <div className="flex flex-wrap gap-1.5">
            {unclaimed.map((a) => (
              <span key={a} className="rounded-full bg-surface px-2.5 py-1 text-sm ring-1 ring-line">
                {a}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StatusBadge({ group: g }: { group: AnswerGroup }) {
  const host = g.source === 'host' ? ' · المضيف' : ''
  if (g.status === 'unknown')
    return (
      <span className="flex shrink-0 items-center gap-1 rounded-full bg-reward px-2 py-0.5 text-xs font-bold text-ink">
        <Clock className="size-3.5" aria-hidden /> مستنية المضيف
      </span>
    )
  if (g.status === 'rejected')
    return <span className="shrink-0 rounded-full bg-error/20 px-2 py-0.5 text-xs font-bold">غلط{host}</span>
  if (g.points > 0)
    return (
      <span className="shrink-0 rounded-full bg-success px-2 py-0.5 text-xs font-bold text-ink">
        <span dir="ltr" className="num">+1</span> فريدة{host}
      </span>
    )
  return (
    <span className="shrink-0 rounded-full bg-line px-2 py-0.5 text-xs font-bold">
      مكررة <span className="num">×{g.sameCount}</span>
      {host}
    </span>
  )
}

function HostControls({
  group: g,
  accepted,
  busy,
  onReview,
}: {
  group: AnswerGroup
  accepted: string[]
  busy: boolean
  onReview: (g: AnswerGroup, verdict: ReviewVerdict, sameAs?: string | null) => void
}) {
  const isCorrect = g.status === 'accepted'
  const btn = 'inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold ring-1 transition disabled:opacity-50'
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
      <button
        type="button"
        disabled={busy || (isCorrect && (g.source === 'system' || !g.canonical))}
        aria-pressed={isCorrect}
        onClick={() => onReview(g, 'correct')}
        className={cn(btn, isCorrect ? 'bg-success text-ink ring-success' : 'bg-surface ring-line')}
      >
        <Check className="size-4" aria-hidden /> صح
      </button>
      <button
        type="button"
        disabled={busy || g.status === 'rejected'}
        aria-pressed={g.status === 'rejected'}
        onClick={() => onReview(g, 'wrong')}
        className={cn(btn, g.status === 'rejected' ? 'bg-error text-ink ring-error' : 'bg-surface ring-line')}
      >
        <X className="size-4" aria-hidden /> غلط
      </button>
      {accepted.length > 0 && (
        <select
          aria-label="اتحسبت نفس إجابة"
          disabled={busy}
          value={g.source === 'host' && g.canonical ? g.canonical : ''}
          onChange={(e) => e.target.value && onReview(g, 'correct', e.target.value)}
          className="min-h-10 max-w-44 rounded-xl bg-surface px-2 text-sm ring-1 ring-line"
        >
          <option value="">نفس إجابة…</option>
          {accepted.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      )}
      {g.source === 'host' && (
        <button type="button" disabled={busy} onClick={() => onReview(g, 'auto')} className={cn(btn, 'bg-surface ring-line')}>
          <RotateCcw className="size-4" aria-hidden /> حكم السيستم
        </button>
      )}
    </div>
  )
}
