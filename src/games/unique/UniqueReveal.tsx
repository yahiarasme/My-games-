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
  const mine = reveal.results.find((r) => r.player_id === meId)
  const groupOf = new Map(groups.flatMap((g) => g.playerIds.map((id) => [id, g] as const)))
  const rows = reveal.results.filter((r) => r.answer !== null).map((result) => ({ result, group: groupOf.get(result.player_id) }))

  let headline: string
  if (!mine) headline = 'تشاهد هذه الجولة. ستلعب من الجولة القادمة.'
  else if (mine.answer === null) headline = round.is_final && mine.stake === 20 ? 'ما جاوبتش وخسرت الرهان −٢٠ 😬' : 'ما وصلتش إجابتك في الجولة دي.'
  else if (mine.status === 'unknown') headline = 'إجابتك مستنية حكم المضيف ⏳'
  else if (round.is_final && mine.stake === 0) headline = 'رهانك ٠. نقطك زي ما هي 🛡️'
  else if (round.is_final && mine.status === 'accepted' && mine.points > 0) headline = 'كسبت الرهان! +٢٠ 🎉'
  else if (round.is_final && mine.stake === 20) headline = 'خسرت الرهان −٢٠ 😬'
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

      {error && (
        <p role="alert" className="text-center text-sm text-error">
          {error}
        </p>
      )}

      <ol className="flex flex-col divide-y divide-line rounded-(--radius-card) bg-surface px-4 shadow-(--shadow-card)" aria-label="إجابات اللاعبين">
        {rows.map(({ result: r, group: g }, i) => {
          const p = byId.get(r.player_id)
          if (!p || !g) return null
          const tone = g.status === 'accepted' ? 'text-[#23854d]' : g.status === 'rejected' ? 'text-[#c93a3a]' : 'text-ink-soft'
          return (
            <motion.li
              key={r.player_id}
              initial={animateIn ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: animateIn ? Math.min(i * 0.06, 0.6) : 0, duration: 0.25 }}
              className="flex items-center gap-3 py-3"
            >
              <span
                dir="ltr"
                className={cn(
                  'num grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold text-white',
                  g.status === 'unknown' || (round.is_final && r.points === 0)
                    ? 'bg-line text-ink-soft'
                    : r.points > 0 ? 'bg-[#23854d]' : 'bg-[#c93a3a]',
                  round.is_final && 'text-base',
                )}
                aria-label={`${r.points} نقطة`}
              >
                {g.status === 'unknown' ? '…' : round.is_final && r.points > 0 ? `+${r.points}` : r.points}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-sm', r.player_id === meId && 'font-bold')}>
                  {p.display_name}
                  {!round.is_final && r.point_pick != null && <span className="num ms-2 text-ink-soft">اختار {r.point_pick}</span>}
                  {round.is_final && <span className="num ms-2 text-ink-soft">رهان {r.stake ?? 0}</span>}
                </p>
                <p className={cn('text-xl font-bold break-words', tone)}>{r.answer}</p>
              </div>
              {isHost ? (
                <VerdictSwitch group={g} busy={busy} onReview={review} />
              ) : (
                <PlayerAvatar avatar={p.avatar} seed={p.id} size="md" />
              )}
            </motion.li>
          )
        })}
      </ol>

      {silent.length > 0 && (
        <p className="text-sm text-ink-soft">
          ما جاوبوش: {silent.map((r) => {
            const name = byId.get(r.player_id)?.display_name
            return name && r.point_pick != null ? `${name} (استخدم ${r.point_pick})` : name
          }).filter(Boolean).join('، ')}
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

/** Green = correct, red = wrong, grey = waiting for the host. Tapping flips it. */
function VerdictSwitch({
  group: g,
  busy,
  onReview,
}: {
  group: AnswerGroup
  busy: boolean
  onReview: (g: AnswerGroup, verdict: ReviewVerdict) => void
}) {
  const on = g.status === 'accepted'
  const off = g.status === 'rejected'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on ? 'true' : off ? 'false' : 'mixed'}
      aria-label={`${g.answers.join(' / ')}: ${on ? 'صح' : off ? 'غلط' : 'مستنية حكمك'}`}
      disabled={busy}
      onClick={() => onReview(g, on ? 'wrong' : 'correct')}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 before:absolute before:-inset-2.5 before:content-[""]',
        on ? 'bg-[#23854d]' : off ? 'bg-[#c93a3a]' : 'bg-line ring-2 ring-reward',
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 600, damping: 35 }}
        className={cn(
          'absolute top-0.5 size-5 rounded-full bg-white shadow',
          on || !off ? 'start-0.5' : 'end-0.5',
        )}
      />
    </button>
  )
}
