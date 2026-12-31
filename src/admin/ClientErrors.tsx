import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { digits } from '@/economy/ui/digits'
import { adminApi } from './adminApi'
import type { ClientError } from './types'
import { Banner, Empty, Segmented } from './ui'

const SOURCE: Record<string, string> = { window: 'خطأ في الصفحة', promise: 'عملية فشلت', react: 'شاشة وقعت', api: 'خطأ من السيرفر' }
const when = (iso: string) => new Date(iso).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })

export function ClientErrorsView() {
  const [days, setDays] = useState<'1' | '7' | '30'>('7')
  const [showDone, setShowDone] = useState(false)
  const [list, setList] = useState<ClientError[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    return adminApi.clientErrors(Number(days)).then((r) => setList(r.errors)).catch((e: Error) => setError(e.message))
  }, [days])
  useEffect(() => { setList(null); void load() }, [load])

  const resolve = (e: ClientError) => adminApi.resolveClientError(e.fingerprint, !e.resolved).then(load).catch((x: Error) => setError(x.message))
  const shown = (list ?? []).filter((e) => showDone || !e.resolved)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">أخطاء اللاعبين</h1>
      <Banner>
        كل نوع خطأ بيظهر مرة واحدة مع عدد المرات وعدد اللاعبين، من غير أسماء. أخطاء النت بتتجاهل. لو اتصلّح، علّمه «اتحل»؛ ولو رجع هيظهر تاني لوحده.
        بنحتفظ بـ ٣٠ يوم.
      </Banner>
      <Segmented
        label="الفترة"
        value={days}
        onChange={(v) => setDays(v as typeof days)}
        options={[{ value: '1', label: 'النهارده' }, { value: '7', label: '٧ أيام' }, { value: '30', label: '٣٠ يوم' }]}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> أظهر اللي اتحلّت
      </label>
      {error && <Banner tone="error">{error}</Banner>}
      {!list && !error && <p className="text-ink-soft">جارٍ التحميل…</p>}
      {list && shown.length === 0 && <Empty>مفيش أخطاء في الفترة دي. 🎉</Empty>}
      <ul className="flex flex-col gap-2">
        {shown.map((e) => (
          <li key={e.fingerprint}>
            <Card className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 break-words font-bold" dir="ltr">{e.message}</p>
                <span className="shrink-0 rounded-lg bg-ink/5 px-2 py-1 text-xs">{SOURCE[e.source] ?? e.source}</span>
              </div>
              <p className="text-sm text-ink-soft">
                <span className="num font-bold text-ink">{digits(e.hits)}</span> مرة، <span className="num font-bold text-ink">{digits(e.players)}</span> لاعب،
                آخرها {when(e.last_at)}، أولها {when(e.first_at)}
              </p>
              <p className="text-xs text-ink-soft" dir="ltr">{e.route} · build {e.build}</p>
              {e.stack && (
                <details>
                  <summary className="cursor-pointer text-sm">التفاصيل</summary>
                  <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap text-xs" dir="ltr">{e.stack}{'\n\n'}{e.user_agent}</pre>
                </details>
              )}
              <Button size="sm" variant="secondary" onClick={() => void resolve(e)}>{e.resolved ? 'رجّعه' : 'اتحل'}</Button>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
