import { Card } from '@/components/ui/card'
import type { RoundView } from '@/lib/types'

/** After answering: your own choice and how many answered. Nobody sees others' choices until the reveal. */
export function MajorityWaiting({ round, waiting, stamp }: { round: RoundView; waiting: string; stamp: boolean }) {
  const mine = round.my_submission
  return (
    <Card className="flex flex-col items-center gap-2 text-center">
      <p role="status" data-stamp={stamp} className="text-sm font-bold">{waiting || 'قشطة، وصلت!'}</p>
      {mine && (
        <p className="text-base">
          اخترت <bdi className="rounded-lg bg-ink px-2 py-0.5 font-bold text-white">{mine.answer}</bdi>
          {mine.point_pick != null && <> ولعبت على <bdi className="num font-bold">{mine.point_pick}</bdi></>}
        </p>
      )}
      <p className="text-sm text-ink-soft">
        جاوبوا <bdi dir="ltr" className="num">{round.submitted_count}/{round.eligible_count}</bdi> · الاختيارات هتبان مع النتيجة
      </p>
    </Card>
  )
}
