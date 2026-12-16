import { motion } from 'motion/react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/numbers'
import type { PlayerView, RoundView } from '@/lib/types'

export function ClosestReveal({
  round,
  players,
  meId,
  animateIn,
}: {
  round: RoundView
  players: PlayerView[]
  meId: string
  animateIn: boolean
}) {
  const reveal = round.reveal
  if (!reveal) return null
  const byId = new Map(players.map((p) => [p.id, p]))
  const unit = round.question.unit
  const mine = reveal.results.find((r) => r.player_id === meId)

  let headline: string
  if (!mine) headline = 'تشاهد هذه الجولة. ستلعب من الجولة القادمة.'
  else if (mine.answer === null) headline = 'لم تصل إجابتك في هذه الجولة.'
  else if (mine.points > 0) headline = Number(mine.distance) === 0 ? 'إجابة مضبوطة! 🎯' : 'كنت الأقرب! 🎯'
  else headline = `كنت بعيدًا بفارق ${formatNumber(mine.distance)}`

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-2 text-center" style={{ backgroundColor: 'color-mix(in oklab, var(--color-blue) 14%, white)' }}>
        <p className="text-sm text-ink-soft">{round.question.prompt}</p>
        <motion.p
          initial={animateIn ? { scale: 0.6, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 18 }}
          className="num text-5xl font-bold"
        >
          {formatNumber(reveal.numeric_target)}
        </motion.p>
        {unit && <p className="text-sm font-medium">{unit}</p>}
      </Card>

      <p className="text-center text-lg font-semibold" role="status">
        {headline}
      </p>

      <ol className="flex flex-col gap-2" aria-label="إجابات اللاعبين">
        {reveal.results.map((r, i) => {
          const p = byId.get(r.player_id)
          if (!p) return null
          const won = r.points > 0
          return (
            <motion.li
              key={r.player_id}
              initial={animateIn ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: animateIn ? Math.min(i * 0.06, 0.6) : 0, duration: 0.25 }}
              className={cn(
                'flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1',
                won ? 'bg-success/15 ring-success' : 'bg-surface ring-line',
                r.player_id === meId && !won && 'ring-2 ring-ink',
              )}
            >
              <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.display_name}</p>
                {r.point_pick !== null && <p className="text-xs text-ink-soft">{r.answer === null ? 'تلقائيًا' : 'القيمة'} {r.point_pick}</p>}
              </div>
              {r.answer === null ? (
                <span className="text-sm text-ink-soft">لم يُجب</span>
              ) : (
                <span className="flex flex-col items-end">
                  <span className="num text-lg font-bold">{formatNumber(r.value)}</span>
                  <span className="text-xs text-ink-soft">
                    الفرق <span className="num">{formatNumber(r.distance)}</span>
                  </span>
                </span>
              )}
              <span dir="ltr" className={cn('num rounded-full px-2 py-0.5 text-sm font-bold', won ? 'bg-success text-ink' : 'text-ink-soft')}>+{r.points}</span>
            </motion.li>
          )
        })}
      </ol>
    </div>
  )
}
