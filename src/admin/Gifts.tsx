import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { digits } from '@/economy/ui/digits'
import { adminApi, AdminError } from './adminApi'
import type { GiftPlayer, GiftRow } from './types'
import { Banner, Empty, Field, TextInput } from './ui'

export const MAX_GIFT = 200

const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : '—'

export function giftProblem(amount: number, reason: string): string | null {
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_GIFT) return `المبلغ من ١ إلى ${digits(MAX_GIFT)}`
  if (reason.trim().length < 3) return 'اكتب السبب (٣ حروف على الأقل)'
  return null
}

export function GiftsView() {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<GiftPlayer[] | null>(null)
  const [picked, setPicked] = useState<GiftPlayer | null>(null)
  const [amount, setAmount] = useState('50')
  const [reason, setReason] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [gifts, setGifts] = useState<GiftRow[]>([])

  const loadGifts = () => adminApi.listGifts().then(setGifts).catch(() => {})
  useEffect(() => { void loadGifts() }, [])

  const search = async () => {
    setError(null); setDone(null); setPicked(null)
    if (query.trim().length < 2) return setError('اكتب حرفين على الأقل')
    try { setFound(await adminApi.findPlayers(query)) } catch (e) { setError((e as Error).message) }
  }

  const n = Number(amount)
  const problem = giftProblem(n, reason)
  const send = async () => {
    if (!picked || problem || busy) return
    setBusy(true); setError(null)
    try {
      const r = await adminApi.giftFakka({ profile: picked.id, amount: n, reason: reason.trim(), requestId })
      setDone(`اتبعتت ${digits(r.amount)} فكّة لـ ${picked.display_name}. رصيده دلوقتي ${digits(r.balance)}.`)
      setPicked(null); setFound(null); setReason(''); setRequestId(crypto.randomUUID())
      void loadGifts()
    } catch (e) {
      setError(e instanceof AdminError ? e.message : 'حصل خطأ')
    } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">هدايا الفكّة</h1>
      <Banner>
        الهدية بتوصل اللاعب فورًا وبتتسجل في دفتر الفكّة واللاعب يشوفها في سجله باسم «هدية من قشطة». أقصى هدية {digits(MAX_GIFT)} فكّة في المرة،
        والسبب إجباري. الضيوف ممكن أسماؤهم تتكرر، فراجع الإيميل أو آخر نشاط أو عدد الماتشات قبل ما تبعت.
      </Banner>
      <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void search() }}>
        <div className="flex-1">
          <Field label="دوّر على لاعب (اسم أو إيميل أو كود)">
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} />
          </Field>
        </div>
        <button type="submit" className="h-10 rounded-xl bg-ink px-4 font-bold text-white">بحث</button>
      </form>
      {error && <Banner tone="error">{error}</Banner>}
      {done && <Banner tone="success">{done}</Banner>}
      {found && found.length === 0 && <Empty>ملقيناش حد بالاسم ده.</Empty>}
      {found && found.length > 0 && !picked && (
        <ul className="flex flex-col gap-2">
          {found.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setPicked(p)} className="flex w-full items-center gap-3 rounded-2xl bg-surface p-3 text-start ring-1 ring-line">
                <span className="text-2xl">{p.avatar}</span>
                <span className="flex flex-1 flex-col">
                  <strong>{p.display_name}</strong>
                  <span className="text-xs text-ink-soft">
                    {p.is_guest ? 'ضيف' : (p.email ?? 'حساب Google')} · {digits(p.matches)} ماتش · آخر نشاط {when(p.last_active)} · كود {p.id.slice(0, 6)}
                  </span>
                </span>
                <span className="num text-sm">{digits(p.balance)} فكّة</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && (
        <Card className="flex flex-col gap-3">
          <p className="font-bold">{picked.avatar} {picked.display_name} <span className="text-xs font-normal text-ink-soft">({picked.is_guest ? 'ضيف' : picked.email ?? 'Google'} · كود {picked.id.slice(0, 6)} · رصيده {digits(picked.balance)})</span></p>
          <Field label={`المبلغ (١ إلى ${digits(MAX_GIFT)})`}>
            <TextInput type="number" inputMode="numeric" min={1} max={MAX_GIFT} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="السبب (محفوظ في السجل)">
            <TextInput value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {problem && <p className="text-sm text-ink-soft">{problem}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={!!problem || busy} onClick={() => void send()} className="h-10 rounded-xl bg-ink px-4 font-bold text-white disabled:opacity-40">
              {busy ? 'بيتبعت…' : `ابعت ${digits(n || 0)} فكّة لـ ${picked.display_name}`}
            </button>
            <button type="button" onClick={() => setPicked(null)} className="h-10 rounded-xl px-4 ring-1 ring-line">رجوع</button>
          </div>
        </Card>
      )}
      <h2 className="font-bold">آخر الهدايا</h2>
      {gifts.length === 0 ? <Empty>لسه مفيش هدايا.</Empty> : (
        <ul className="flex flex-col gap-1 text-sm">
          {gifts.map((g) => (
            <li key={g.receipt_id} className="flex items-center gap-2 rounded-xl bg-surface p-2 ring-1 ring-line">
              <span>{g.avatar}</span><strong>{g.display_name ?? '—'}</strong>
              <span className="num">+{digits(g.amount)}</span>
              <span className="flex-1 text-ink-soft">{g.reason}</span>
              <span className="text-xs text-ink-soft">{when(g.event_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
