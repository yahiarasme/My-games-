import { ArrowRight, Check, Copy } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { digits } from '@/economy/ui/digits'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { navigate } from '@/lib/router'
import happy from './art/happy.svg'
import icon from './art/icon.svg'
import sleepy from './art/sleepy.svg'
import { Thanks } from './Thanks'
import { noteCode, peopleLabel, readDraft, saveDraft, TREATS, type Draft, type SupportState, type TreatId } from './treats'

function Owner({ art = sleepy, children }: { art?: string; children: ReactNode }) {
  return (
    <div className="flex items-end gap-2">
      <img src={art} alt="" aria-hidden="true" width={112} height={112} className="shrink-0 max-[374px]:size-22" />
      <p className="mb-2 flex-1 rounded-2xl rounded-es-sm bg-white p-3 text-sm leading-relaxed font-bold shadow-[0_3px_0_var(--color-ink)] ring-2 ring-ink">{children}</p>
    </div>
  )
}

/** Real money only: before the first confirmed treat there is no number to show, just an invitation. */
function Progress({ state }: { state: SupportState }) {
  const raised = state.raised ?? 0
  if (raised === 0) return <p className="rounded-2xl bg-white p-3 text-center font-bold ring-2 ring-line">مين أول واحد يعزمه الشهر ده؟</p>
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 ring-2 ring-line">
      <p className="text-sm font-bold">{state.goal ? 'الجمعية: تمن سيرفر الشهر' : 'عزومات الشهر ده'}</p>
      {!!state.goal && (
        <span role="progressbar" aria-label="تمن سيرفر الشهر" aria-valuemin={0} aria-valuemax={state.goal} aria-valuenow={Math.min(raised, state.goal)}
          className="block h-4 overflow-hidden rounded-full bg-reward/30 ring-2 ring-ink">
          <span className="block h-full bg-primary" style={{ width: `${Math.min(100, (raised / state.goal) * 100)}%` }} />
        </span>
      )}
      <p className="text-xs text-ink-soft">{digits(raised)}{state.goal ? ` من ${digits(state.goal)}` : ''} جنيه · {peopleLabel(state.supporters ?? 0)}</p>
    </div>
  )
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3 rounded-2xl bg-white p-3 text-sm leading-7 ring-2 ring-line">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{digits(n)}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  )
}

function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <span className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-bg ps-3">
      <bdi className="min-w-0 text-base font-bold break-words select-all">{text}</bdi>
      <Button variant="ghost" size="sm" aria-label={label} className="shrink-0"
        onClick={() => { void navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {}) }}>
        {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}<span aria-live="polite">{copied ? 'اتنسخ' : 'انسخ'}</span>
      </Button>
    </span>
  )
}

/** «اعزم صاحب اللعبة»: pick a treat, pay by transfer outside the app, say so. The owner confirms by hand. */
export function SupportPage({ name }: { name: string }) {
  const [state, setState] = useState<SupportState | null>(null)
  const [draft, setDraftState] = useState<Draft | null>(readDraft)
  const [picked, setPicked] = useState<TreatId>('tea')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    api.support().then((s) => { if (alive) { setState(s); setError(null) } }).catch((e) => { if (alive) setError(errorMessage(e)) })
    return () => { alive = false }
  }, [attempt])

  const setDraft = (d: Draft | null) => { saveDraft(d); setDraftState(d); setError(null); window.scrollTo(0, 0) }
  const send = async () => {
    if (!draft || busy) return
    setBusy(true); setError(null)
    try {
      await api.sendSupport(draft.id, draft.treat)
      setDraft(null); setSent(true); setAttempt((a) => a + 1)
    } catch (e) { setError(errorMessage(e)) } finally { setBusy(false) }
  }

  const home = <Button variant="ghost" size="md" block onClick={() => navigate('/')}><ArrowRight size={18} />رجوع للرئيسية</Button>
  const amountOf = (id: TreatId) => state?.treats?.find((t) => t.id === id)?.amount ?? 0
  const alert = error && <p role="alert" className="rounded-xl bg-error/10 px-3 py-2 text-sm">{error}</p>

  if (!state) return (
    <Screen brand="profile" footer={home}>
      {error
        ? <div role="alert" className="mt-16 flex flex-col gap-3 rounded-2xl bg-white p-5 text-center"><p className="font-bold">{error}</p><Button variant="secondary" size="md" onClick={() => setAttempt((a) => a + 1)}>جرّب تاني</Button></div>
        : <p role="status" className="mt-16 text-center text-ink-soft">بنحمّل…</p>}
    </Screen>
  )

  const thanks = state.thanks && <Thanks key={state.thanks.id} thanks={state.thanks} name={name} onClose={() => setState({ ...state, thanks: null })} />

  if (!state.enabled) return (
    <Screen brand="profile" footer={home}>
      <div className="mt-16"><Owner>العزومات مقفولة دلوقتي. تسلم على نيتك!</Owner></div>
      {thanks}
    </Screen>
  )

  if (sent) return (
    <Screen brand="profile" footer={<Button block onClick={() => navigate('/')}>يلا نلعب</Button>}>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <img src={happy} alt="" aria-hidden="true" width={180} height={180} />
        <h1 className="text-2xl font-extrabold">عزومتك اتسجلت!</h1>
        <p className="leading-relaxed text-ink-soft">صاحب اللعبة هيتأكد إن التحويل وصل، وهتلاقي الشكر مستنيك هنا.</p>
      </div>
      {thanks}
    </Screen>
  )

  if (draft) {
    const treat = TREATS[draft.treat]
    return (
      <Screen brand="profile" footer={<Button block disabled={busy} onClick={() => void send()}>{busy ? 'لحظة…' : 'حوّلت'}</Button>}>
        <header className="flex items-center gap-2 pt-1">
          <Button variant="ghost" size="icon" aria-label="غيّر العزومة" disabled={busy} onClick={() => setDraft(null)}><ArrowRight size={20} /></Button>
          <h1 className="text-2xl font-extrabold">{treat.name}</h1>
        </header>
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-2 ring-line">
          <img src={treat.art} alt="" aria-hidden="true" width={72} height={72} />
          <p><strong className="text-xl">{digits(amountOf(draft.treat))} جنيه</strong><br /><span className="text-sm text-ink-soft">{treat.note}</span></p>
        </div>
        <ol className="flex flex-col gap-3">
          <Step n={1}>حوّل المبلغ على:<CopyText text={state.pay_to ?? ''} label="انسخ بيانات التحويل" /></Step>
          <Step n={2}>اكتب ده في ملاحظة التحويل عشان نعرف إنها منك:<CopyText text={`${name} ${noteCode(draft.id)}`} label="انسخ الملاحظة" /></Step>
          <Step n={3}>ارجع هنا ودوس «حوّلت».</Step>
        </ol>
        <Owner>براجع التحويلات بنفسي، فممكن آخد شوية وقت.</Owner>
        {alert}
        {thanks}
      </Screen>
    )
  }

  return (
    <Screen brand="profile" footer={<Button block onClick={() => setDraft({ id: crypto.randomUUID(), treat: picked })}>اعزمه بـ {digits(amountOf(picked))} جنيه</Button>}>
      <header className="flex items-center gap-2 pt-1">
        <Button variant="ghost" size="icon" aria-label="رجوع للرئيسية" onClick={() => navigate('/')}><ArrowRight size={20} /></Button>
        <img src={icon} alt="" aria-hidden="true" width={40} height={40} />
        <h1 className="text-2xl font-extrabold max-[374px]:text-lg!">اعزم صاحب اللعبة</h1>
      </header>
      <Owner>سهران على اللعبة من امبارح.. تعزمني على حاجة؟</Owner>
      <Progress state={state} />
      {!!state.pending && <p role="status" className="rounded-2xl bg-(--success-surface) p-3 text-sm font-bold text-success">عزومتك وصلتنا، ولسه بنتأكد من التحويل.</p>}
      <div role="radiogroup" aria-label="اختار العزومة" className="grid grid-cols-2 gap-3">
        {(state.treats ?? []).filter((t) => t.id in TREATS).map(({ id, amount }) => (
          <label key={id} className={cn('press flex cursor-pointer flex-col items-center gap-1 rounded-2xl bg-white p-3 text-center ring-2 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink',
            picked === id ? 'shadow-[0_4px_0_var(--color-ink)] ring-ink' : 'ring-line')}>
            <input type="radio" name="treat" value={id} checked={picked === id} onChange={() => setPicked(id)} className="sr-only" />
            <img src={TREATS[id].art} alt="" aria-hidden="true" width={80} height={80} />
            <strong>{TREATS[id].name}</strong>
            <span className="text-xs text-ink-soft">{TREATS[id].note}</span>
            <span className="mt-1 rounded-full bg-ink px-3 py-1 text-sm font-bold text-white">{digits(amount)} جنيه</span>
          </label>
        ))}
      </div>
      <p className="text-center text-xs leading-relaxed text-ink-soft">دي فلوس حقيقية مش فكّة، وبتروح لتشغيل اللعبة. مبتدّيش أي ميزة في اللعب.</p>
      {alert}
      {thanks}
    </Screen>
  )
}
