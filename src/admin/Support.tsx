import { useCallback, useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { digits } from '@/economy/ui/digits'
import { instapayLink, TREATS } from '@/support/treats'
import { adminApi } from './adminApi'
import type { AdminSupport, SupportTransfer } from './types'
import { Banner, Empty, Field, TextInput } from './ui'

const when = (iso: string) =>
  new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
const STATUS = { pending: 'مستنية تأكيد', confirmed: 'وصلت', rejected: 'موصلتش' }
const button = 'min-h-11 rounded-xl px-4 text-sm font-bold disabled:opacity-40'

/** «العزومات»: transfer details, the monthly goal, and confirming by hand that each transfer arrived. */
export function SupportView() {
  const [data, setData] = useState<AdminSupport | null>(null)
  const [payTo, setPayTo] = useState('')
  const [goal, setGoal] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const load = useCallback(async () => {
    const d = await adminApi.support()
    setData(d)
    return d
  }, [])
  useEffect(() => {
    load().then((d) => { setPayTo(d.pay_to); setGoal(d.goal ? String(d.goal) : '') }).catch((e) => setError((e as Error).message))
  }, [load])

  const run = async (work: () => Promise<unknown>, message: string) => {
    if (busy) return
    setBusy(true); setError(null); setDone(null)
    try { await work(); await load(); setDone(message) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const link = instapayLink(payTo)
  const save = (enabled: boolean) => run(() => adminApi.saveSupport({ enabled, payTo: link ?? '', goal: goal.trim() ? Number(goal) : null }),
    enabled ? 'اتحفظ، والعزومات ظاهرة للاعبين.' : 'اتحفظ، والعزومات مخفية عن اللاعبين.')
  const goalBad = goal.trim() !== '' && !(Number.isInteger(Number(goal)) && Number(goal) >= 1 && Number(goal) <= 1_000_000)

  if (!data) return error ? <Banner tone="error">{error}</Banner> : <p className="text-ink-soft">جارٍ التحميل…</p>
  const decide = (t: SupportTransfer, confirm: boolean) =>
    run(() => adminApi.decideSupport(t.id, confirm), confirm ? 'اتأكدت، واللاعب هيشوف الشكر أول ما يفتح اللعبة.' : 'اتسجلت إنها موصلتش.')

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">العزومات</h1>
      <p className="text-sm text-ink-soft">الشهر ده وصل {digits(data.raised)} جنيه من {digits(data.supporters)} لاعب. المحسوب هو اللي إنت أكدته بس.</p>
      {error && <Banner tone="error">{error}</Banner>}
      {done && <Banner tone="success">{done}</Banner>}
      <Card className="flex flex-col gap-3">
        <p className="font-bold">{data.enabled ? 'ظاهرة للاعبين' : 'مخفية عن اللاعبين'}</p>
        <Field label="لينك الدفع بتاعك من InstaPay" hint="من تطبيق InstaPay اعمل مشاركة للينك الدفع والصقه هنا زي ما هو. اللاعب بيدوس عليه يفتح التطبيق على اسمك."
          error={payTo.trim() && !link ? 'ده مش لينك InstaPay. لازم يبدأ بـ https://ipn.eg/S/' : undefined}>
          <TextInput dir="ltr" value={payTo} onChange={(e) => setPayTo(e.target.value)} />
        </Field>
        <Field label="هدف الشهر بالجنيه" hint="سيبه فاضي لو مش عاوز شريط الجمعية يظهر." error={goalBad ? 'اكتب رقم صحيح من ١ لمليون.' : undefined}>
          <TextInput type="number" inputMode="numeric" min={1} value={goal} onChange={(e) => setGoal(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || goalBad || !link} onClick={() => void save(true)} className={`${button} bg-ink text-white`}>{data.enabled ? 'احفظ' : 'احفظ وأظهرها للاعبين'}</button>
          <button type="button" disabled={busy || goalBad || (!!payTo.trim() && !link)} onClick={() => void save(false)} className={`${button} ring-1 ring-line`}>{data.enabled ? 'اخفيها' : 'احفظ من غير ما تظهر'}</button>
        </div>
      </Card>
      <h2 className="font-bold">التحويلات</h2>
      {data.transfers.length === 0 ? <Empty>لسه مفيش عزومات.</Empty> : (
        <ul className="flex flex-col gap-2">
          {data.transfers.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
              <img src={TREATS[t.treat].art} alt="" width={44} height={44} />
              <span className="flex min-w-40 flex-1 flex-col">
                <strong>{digits(t.amount)} جنيه · {t.display_name ?? 'حساب محذوف'}</strong>
                <span className="text-xs text-ink-soft">{TREATS[t.treat].name} · {when(t.created_at)} · {STATUS[t.status]}</span>
              </span>
              {t.status !== 'confirmed' && <button type="button" disabled={busy} onClick={() => void decide(t, true)} className={`${button} bg-ink text-white`}>وصلت</button>}
              {t.status !== 'rejected' && <button type="button" disabled={busy} onClick={() => void decide(t, false)} className={`${button} ring-1 ring-line`}>موصلتش</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
