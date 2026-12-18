import { SoundButton } from '@/components/RoomSound'
import { Trophy } from 'lucide-react'
import { useEffect } from 'react'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import type { PlayerView, RoundView } from '@/lib/types'
import { Leaderboard } from './Leaderboard'

export function RoundStandings({ players, meId, round }: {
  players: PlayerView[]
  meId: string
  round: RoundView
}) {
  const first = useFirstSeen(`scores:${round.id}`)
  useEffect(() => { window.scrollTo(0, 0) }, [round.id])
  const gained = Object.fromEntries((round.reveal?.results ?? []).map(r => [r.player_id, r.points]))
  return (
    <>
      <header className="flex items-center gap-3 pt-2">
        <span className="grid size-12 place-items-center rounded-xl bg-reward ring-2 ring-ink"><Trophy aria-hidden /></span>
        <div>
          <p className="text-sm text-ink-soft">{round.is_final ? 'السؤال الأخير' : `الجولة ${round.round_number} من ${round.total_rounds}`}</p>
          <h1 className="text-2xl font-bold">ترتيب اللاعبين</h1>
        </div>
        <div className="ms-auto"><SoundButton /></div>
      </header>
      <section className="space-y-2">
        <div aria-hidden className="flex items-center gap-2 px-3 text-center text-xs font-semibold text-ink-soft">
          <span className="w-6">#</span>
          <span className="flex-1 text-start">اللاعب</span>
          <span className="w-11">الجولة</span>
          <span className="w-12">المجموع</span>
        </div>
        <Leaderboard players={players} meId={meId} gained={gained} animateScores={first} />
      </section>
    </>
  )
}
