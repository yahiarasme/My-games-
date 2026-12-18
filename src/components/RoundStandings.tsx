import { SoundButton } from '@/components/RoomSound'
import { motion, useReducedMotion } from 'motion/react'
import { roundRanking } from '@/lib/ranking'
import { scoreLine } from '@/lib/banter'
import { Trophy } from 'lucide-react'
import { useEffect } from 'react'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import type { PlayerView, RoundView } from '@/lib/types'
import { Leaderboard } from './Leaderboard'

export function RoundStandings({ players, meId, round, roomId }: {
  roomId: string
  players: PlayerView[]
  meId: string
  round: RoundView
}) {
  const first = useFirstSeen(`scores:${round.id}`)
  useEffect(() => { window.scrollTo(0, 0) }, [round.id])
  const reduce = useReducedMotion()
  const gained = Object.fromEntries((round.reveal?.results ?? []).map(r => [r.player_id, r.points]))
  const { before, after } = roundRanking(players, gained)
  const newLeader = after.some(p => p.rank === 1 && !before.some(b => b.id === p.id && b.rank === 1))
  const comment = round.is_final
    ? newLeader ? 'يا نهار أبيض! الترتيب اتقلب!' : after[1]?.rank === 1 ? 'تعادل في الصدارة!' : 'الكبير كبير برضه!'
    : scoreLine(round, players, meId, roomId)
  return (
    <>
      <header className="flex items-center gap-3 pt-2">
        <span className="grid size-12 place-items-center rounded-xl bg-reward ring-2 ring-ink"><Trophy aria-hidden /></span>
        <div>
          <p className="text-sm text-ink-soft">{round.is_final ? 'سؤال الحسم' : `السؤال ${round.round_number} من ${round.total_rounds}`}</p>
          <h1 className="text-2xl font-bold">ترتيب اللاعبين</h1>
        </div>
        <div className="ms-auto"><SoundButton /></div>
      </header>
      {comment && (
        <motion.p className="text-center text-sm font-bold" initial={first && !reduce ? { opacity: 0 } : false}
          animate={{ opacity: 1 }} transition={{ delay: 1.3, duration: 0.15 }}>
          {comment}
        </motion.p>
      )}
      <section className="space-y-2">
        <div aria-hidden className="flex items-center gap-2 px-3 text-center text-xs font-semibold text-ink-soft">
          <span className="w-6">#</span>
          <span className="flex-1 text-start">اللاعب</span>
          <span className="w-11">السؤال</span>
          <span className="w-12">المجموع</span>
        </div>
        <Leaderboard players={players} meId={meId} gained={gained} animateScores={first} />
      </section>
    </>
  )
}
