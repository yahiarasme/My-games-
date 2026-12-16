import { Plus, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { gameMeta } from '@/games/registry'
import { adminApi } from './adminApi'
import type { Overview, QuestionFilters } from './types'
import { Banner } from './ui'

export function OverviewScreen({
  onOpen,
  onImport,
}: {
  onOpen: (filters: QuestionFilters, create?: boolean) => void
  onImport: () => void
}) {
  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    adminApi.overview().then(setData).catch((e: Error) => setError(e.message))
  }, [])

  if (error) return <Banner tone="error">{error}</Banner>
  if (!data) return <p className="text-ink-soft">جارٍ التحميل…</p>

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <Button size="md" onClick={() => onOpen({}, true)}>
          <Plus className="size-4" aria-hidden /> سؤال جديد
        </Button>
        <Button size="md" variant="secondary" onClick={onImport}>
          <Upload className="size-4" aria-hidden /> استيراد من CSV
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        {data.games.map((g) => {
          const meta = gameMeta(g.id)
          return (
            <Card key={g.id} className="flex flex-col gap-3" style={{ backgroundColor: `color-mix(in oklab, ${meta.accent} 14%, white)` }}>
              <div className="flex items-center justify-between">
                <span className="font-bold">
                  {meta.emoji} {g.name}
                </span>
                <span className="rounded-full bg-surface/80 px-2 py-0.5 text-xs">{g.is_enabled ? 'متاحة للعب' : 'قيد التطوير'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    ['published', 'منشور'],
                    ['draft', 'مسودة'],
                    ['archived', 'مؤرشف'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onOpen({ game_type: g.id, status: k })}
                    className="flex flex-col rounded-xl bg-surface/80 py-2 transition hover:bg-surface"
                  >
                    <span className="num text-2xl font-bold">{g[k]}</span>
                    <span className="text-xs text-ink-soft">{label}</span>
                  </button>
                ))}
              </div>
            </Card>
          )
        })}
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ['التصنيفات', data.categories],
            ['الحزم', data.packs],
            ['غرف آخر ٢٤ ساعة', data.rooms_24h],
            ['لاعبون آخر ٢٤ ساعة', data.players_24h],
          ] as const
        ).map(([label, n]) => (
          <Card key={label} className="flex flex-col gap-1 p-4">
            <span className="num text-2xl font-bold">{n}</span>
            <span className="text-sm text-ink-soft">{label}</span>
          </Card>
        ))}
      </section>

      <Banner>
        الأسئلة المنشورة فقط هي التي تظهر في اللعب، وإذا كان السؤال داخل حزمة فلازم الحزمة نفسها تكون منشورة. أسئلة «المتكرر غلط» و«الأغلبية
        تكسب» تقدر تجهّزها من الآن، وهتظهر أول ما اللعبتين يتفعّلوا.
      </Banner>
    </div>
  )
}
