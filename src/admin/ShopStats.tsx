import { useEffect, useMemo, useState } from 'react'
import { Card } from '@/components/ui/card'
import { digits } from '@/economy/ui/digits'
import { adminApi } from './adminApi'
import { rank, wornShare, type Sort } from './shopStatsRank'
import type { ShopStats } from './types'
import { Banner, Empty, Segmented } from './ui'

const SLOT_LABEL: Record<string, string> = { frame: 'إطار', title: 'لقب', reaction: 'ستيكر', entrance: 'دخلة', celebration: 'احتفال' }

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="flex flex-col gap-1">
      <span className="text-sm text-ink-soft">{label}</span>
      <span className="num text-2xl font-bold">{value}</span>
      {sub && <span className="text-xs text-ink-soft">{sub}</span>}
    </Card>
  )
}

export function ShopStatsView() {
  const [days, setDays] = useState<'7' | '30' | '90'>('30')
  const [sort, setSort] = useState<Sort>('sales')
  const [stats, setStats] = useState<ShopStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setStats(null)
    setError(null)
    adminApi.shopStats(Number(days)).then((s) => live && setStats(s)).catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [days])

  const items = useMemo(() => (stats ? rank(stats.items, sort) : []), [stats, sort])
  const maxDaily = stats ? Math.max(1, ...stats.daily.map((d) => d.sales)) : 1

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">إحصائيات الكشك</h1>
      <Banner>
        المبيعات من دفتر الفكّة: بس المشتريات اللي اتدفع فيها فكّة (مشتريات المشرف التجريبية مش محسوبة). «لابسه» هو عدد اللي لابسينه دلوقتي، والاحتفالات
        كمان بنعرف كام مرة ظهرت فعلًا في فوز. أعداد بس، من غير أسماء لاعبين.
      </Banner>
      <Segmented
        label="الفترة"
        value={days}
        onChange={(v) => setDays(v as typeof days)}
        options={[{ value: '7', label: '٧ أيام' }, { value: '30', label: '٣٠ يوم' }, { value: '90', label: '٩٠ يوم' }]}
      />
      {error && <Banner tone="error">{error}</Banner>}
      {!stats && !error && <p className="text-ink-soft">جارٍ التحميل…</p>}
      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={`مبيعات آخر ${digits(stats.days)} يوم`} value={digits(stats.totals.paid_sales_period)} sub={`من ${digits(stats.totals.paid_sales)} من الأول`} />
            <Stat label="فكّة اتصرفت" value={digits(stats.totals.revenue_period)} sub={`من ${digits(stats.totals.revenue)} من الأول`} />
            <Stat label="مشترين" value={digits(stats.totals.buyers_period)} sub={`من ${digits(stats.totals.buyers)} من الأول`} />
            <Stat
              label="متوسط الشراية"
              value={stats.totals.paid_sales_period ? digits(Math.round(stats.totals.revenue_period / stats.totals.paid_sales_period)) : '—'}
              sub="فكّة للقطعة"
            />
          </div>

          <Card className="flex flex-col gap-2">
            <h2 className="font-bold">المبيعات يوم بيوم (آخر ١٤ يوم)</h2>
            <div className="flex h-24 items-end gap-1" role="img" aria-label="عدد المبيعات في كل يوم من آخر أربعة عشر يومًا">
              {stats.daily.map((d) => (
                <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.sales}`}>
                  <div className="rounded-t bg-ink" style={{ height: `${(d.sales / maxDaily) * 100}%`, minHeight: d.sales ? 3 : 0 }} />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xs text-ink-soft"><span>من ١٤ يوم</span><span>اليوم</span></div>
            <p className="text-xs text-ink-soft">أعلى يوم: <span className="num">{digits(Math.max(...stats.daily.map((d) => d.sales)))}</span> مبيعات. اليوم بتوقيت القاهرة.</p>
          </Card>

          <Segmented
            label="الترتيب"
            value={sort}
            onChange={(v) => setSort(v as Sort)}
            options={[{ value: 'sales', label: 'الأكثر مبيعًا' }, { value: 'usage', label: 'الأكثر استخدامًا' }]}
          />
          {items.length === 0 ? (
            <Empty>مفيش عناصر.</Empty>
          ) : (
            <ol className="flex flex-col gap-2">
              {items.map((i, n) => {
                const share = wornShare(i)
                return (
                  <li key={i.sku}>
                    <Card className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-bold">
                          <span className="num text-ink-soft">{digits(n + 1)}</span> - {i.name}{' '}
                          <span className="text-sm font-normal text-ink-soft">({SLOT_LABEL[i.slot] ?? i.slot}{i.active ? '' : '، متقاعد'})</span>
                        </span>
                        <span className="num shrink-0 text-sm">{digits(i.price)} فكّة</span>
                      </div>
                      <p className="text-sm">
                        {i.paid_sales === 0 ? (
                          <span className="text-ink-soft">لسه ما اتباعش</span>
                        ) : (
                          <>
                            بيع <span className="num font-bold">{digits(i.sales_period)}</span> في الفترة،{' '}
                            <span className="num">{digits(i.paid_sales)}</span> من الأول، إيراد <span className="num">{digits(i.revenue)}</span> فكّة
                          </>
                        )}
                      </p>
                      <p className="text-sm text-ink-soft">
                        مع <span className="num">{digits(i.owners)}</span>، لابسه <span className="num">{digits(i.equipped)}</span>
                        {share !== null && <> (<span className="num">{digits(share)}</span>٪ من اللي معاهم)</>}
                        {i.times_shown !== null && <>، ظهر في <span className="num">{digits(i.times_shown)}</span> فوز</>}
                      </p>
                    </Card>
                  </li>
                )
              })}
            </ol>
          )}
        </>
      )}
    </div>
  )
}
