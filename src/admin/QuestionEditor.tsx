import { Plus, Trash2, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { GAMES, gameMeta } from '@/games/registry'
import { cn } from '@/lib/cn'
import type { GameTypeId } from '@/lib/types'
import { adminApi } from './adminApi'
import {
  DIFFICULTY_LABEL,
  type AcceptedAnswer,
  type AdminQuestion,
  type Difficulty,
  type FieldError,
  type PackRow,
  type QuestionFilters,
  type QuestionStatus,
} from './types'
import { Banner, Field, Segmented, Select, TextArea, TextInput } from './ui'

interface Draft {
  game_type: GameTypeId
  prompt: string
  difficulty: Difficulty
  status: QuestionStatus
  pack_id: string
  source: string
  numeric_target: string
  numeric_unit: string
  answers: AcceptedAnswer[]
  options: string[]
}

function fromQuestion(q: AdminQuestion | null, defaults: QuestionFilters): Draft {
  return {
    game_type: (q?.game_type ?? (defaults.game_type as GameTypeId) ?? 'closest') || 'closest',
    prompt: q?.prompt ?? '',
    difficulty: q?.difficulty ?? 'medium',
    status: q?.status ?? 'draft',
    pack_id: q?.pack_id ?? (defaults.pack_id && defaults.pack_id !== 'none' ? defaults.pack_id : ''),
    source: q?.source ?? '',
    numeric_target: q?.numeric_target === null || q?.numeric_target === undefined ? '' : String(q.numeric_target),
    numeric_unit: q?.numeric_unit ?? '',
    answers: q?.accepted_answers?.length ? q.accepted_answers : [{ answer: '', aliases: [] }],
    options: q?.options?.length ? q.options : ['', ''],
  }
}

export function QuestionEditor({
  question,
  packs,
  defaults,
  onClose,
  onSaved,
}: {
  question: AdminQuestion | null
  packs: PackRow[]
  defaults: QuestionFilters
  onClose: () => void
  onSaved: () => void
}) {
  const [d, setD] = useState<Draft>(() => fromQuestion(question, defaults))
  const [errors, setErrors] = useState<FieldError[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const errorFor = (field: string) =>
    errors
      .filter((e) => e.field === field)
      .map((e) => e.message)
      .join(' · ') || undefined

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const meta = gameMeta(d.game_type)
  const game = GAMES.find((g) => g.id === d.game_type)

  const save = async () => {
    setBusy(true)
    setErrors([])
    setMessage(null)
    try {
      const res = await adminApi.saveQuestion({
        id: question?.id,
        game_type: d.game_type,
        prompt: d.prompt,
        difficulty: d.difficulty,
        status: d.status,
        pack_id: d.pack_id || null,
        source: d.source,
        numeric_target: d.game_type === 'closest' ? d.numeric_target : undefined,
        numeric_unit: d.game_type === 'closest' ? d.numeric_unit : undefined,
        accepted_answers:
          (d.game_type === 'who_am_i' || d.game_type === 'unique_answer' || d.game_type === 'common') ? d.answers.filter((a) => a.answer.trim() || a.aliases.length) : undefined,
        options: d.game_type === 'who_am_i' || d.game_type === 'majority' || d.game_type === 'common' ? d.options : undefined,
      })
      if (res.ok) onSaved()
      else setErrors(res.errors)
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!question || !window.confirm('حذف هذا السؤال نهائيًا؟')) return
    setBusy(true)
    try {
      await adminApi.deleteQuestion(question.id)
      onSaved()
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onClick={onClose}>
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={question ? 'تعديل سؤال' : 'سؤال جديد'}
        initial={{ x: '-100%' }}
        animate={{ x: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-3xl flex-col bg-bg shadow-2xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <h2 className="text-lg font-bold">{question ? 'تعديل سؤال' : 'سؤال جديد'}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="إغلاق">
            <X className="size-5" aria-hidden />
          </Button>
        </header>

        <div className="grid flex-1 gap-6 overflow-y-auto p-5 lg:grid-cols-[1fr_16rem]">
          <div className="flex flex-col gap-5">
            <Field label="اللعبة" error={errorFor('game_type')}>
              <Segmented
                label="اللعبة"
                value={d.game_type}
                onChange={(v) => set('game_type', v)}
                options={GAMES.map((g) => ({ value: g.id, label: `${g.emoji} ${g.name}` }))}
              />
            </Field>
            {game?.id === 'who_am_i' ? <Banner>اللعبة متاحة للأدمن بس.</Banner> : game && !game.available && (
              <Banner>هذه اللعبة لم تُفعّل للعب بعد. احفظ أسئلتها من الآن وستظهر عند إطلاقها.</Banner>
            )}

            <Field label={d.game_type === 'who_am_i' ? 'التلميح الصعب الأول' : 'نص السؤال'} error={errorFor('prompt')} hint={`${d.prompt.trim().length}/300`}>
              <TextArea value={d.prompt} maxLength={300} onChange={(e) => set('prompt', e.target.value)} autoFocus={!question} />
            </Field>

            {d.game_type === 'who_am_i' && <div className="grid gap-3">
              {['التصنيف', 'صعب ٢', 'صعب ٣', 'متوسط ١', 'متوسط ٢', 'متوسط ٣', 'سهل ١', 'سهل ٢', 'سهل ٣'].map((name, i) =>
                <Field key={name} label={name} error={i === 0 ? errorFor('options') : undefined}>
                  <TextInput required maxLength={i ? 200 : 32} value={d.options[i] ?? ''} onChange={e =>
                    set('options', Array.from({ length: 9 }, (_, j) => j === i ? e.target.value : d.options[j] ?? ''))} />
                </Field>)}
            </div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الحزمة" error={errorFor('pack')}>
                <Select value={d.pack_id} onChange={(e) => set('pack_id', e.target.value)}>
                  <option value="">بدون حزمة</option>
                  {packs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="flex flex-wrap gap-6">
              <Field label="الصعوبة" error={errorFor('difficulty')}>
                <Segmented
                  label="الصعوبة"
                  value={d.difficulty}
                  onChange={(v) => set('difficulty', v)}
                  options={(['easy', 'medium', 'hard'] as const).map((v) => ({ value: v, label: DIFFICULTY_LABEL[v] }))}
                />
              </Field>
              <Field label="الحالة" error={errorFor('status')}>
                <Segmented
                  label="الحالة"
                  value={d.status}
                  onChange={(v) => set('status', v)}
                  options={[
                    { value: 'draft', label: 'مسودة' },
                    { value: 'published', label: 'منشور' },
                    { value: 'archived', label: 'مؤرشف' },
                  ]}
                />
              </Field>
            </div>

            {d.game_type === 'closest' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="الإجابة الرقمية" error={errorFor('numeric_target')} hint="تقبل الأرقام العربية والإنجليزية">
                  <TextInput dir="ltr" inputMode="decimal" className="num" value={d.numeric_target} onChange={(e) => set('numeric_target', e.target.value)} />
                </Field>
                <Field label="الوحدة (اختياري)" error={errorFor('numeric_unit')} hint="مثلًا: متر، سنة، كيلومتر">
                  <TextInput value={d.numeric_unit} maxLength={30} onChange={(e) => set('numeric_unit', e.target.value)} />
                </Field>
              </div>
            )}

            {d.game_type === 'common' && (
              <OptionsEditor options={d.options} onChange={(o) => set('options', o)} error={errorFor('options')}
                title="الكلمات (٤ إلى ٥) — والإجابات المقبولة تحتها هي المشترك بينهم" min={4} max={5} />
            )}

            {(d.game_type === 'who_am_i' || d.game_type === 'unique_answer' || d.game_type === 'common') && (
              <AnswersEditor single={d.game_type === 'who_am_i'}
                answers={d.answers}
                onChange={(a) => set('answers', a)}
                error={[errorFor('accepted_answers'), errorFor('aliases')].filter(Boolean).join(' · ') || undefined}
              />
            )}

            {d.game_type === 'majority' && (
              <OptionsEditor options={d.options} onChange={(o) => set('options', o)} error={errorFor('options')} />
            )}

            <Field label="المصدر (اختياري)" error={errorFor('source')} hint="لمراجعة صحة المعلومة لاحقًا">
              <TextInput value={d.source} maxLength={200} onChange={(e) => set('source', e.target.value)} />
            </Field>

            {question && question.times_played > 0 && (
              <Banner>لُعب هذا السؤال {question.times_played} مرة. تعديله لا يغيّر الجولات التي انتهت أو الجارية الآن.</Banner>
            )}
            {message && <Banner tone="error">{message}</Banner>}
          </div>

          <Preview d={d} accent={meta.accent} />
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-surface px-5 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
          <Button size="md" onClick={save} disabled={busy}>
            {busy ? 'لحظة…' : 'حفظ'}
          </Button>
          <Button size="md" variant="secondary" onClick={onClose}>
            إلغاء
          </Button>
          <span className="flex-1" />
          {question && (
            <Button size="md" variant="ghost" onClick={remove} disabled={busy} className="text-error">
              <Trash2 className="size-4" aria-hidden /> حذف
            </Button>
          )}
        </footer>
      </motion.aside>
    </div>
  )
}

function AnswersEditor({
  single,
  answers,
  onChange,
  error,
}: {
  single?: boolean
  answers: AcceptedAnswer[]
  onChange: (a: AcceptedAnswer[]) => void
  error?: string
}) {
  const update = (i: number, patch: Partial<AcceptedAnswer>) => onChange(answers.map((a, j) => (j === i ? { ...a, ...patch } : a)))
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium text-ink-soft">الإجابات المقبولة وصيغها البديلة</legend>
      <p className="text-xs text-ink-soft">
        الصيغ البديلة تُحسب كنفس الإجابة (مثلًا «جمهورية مصر العربية» = «مصر»). اكتب الصيغة واضغط Enter.
      </p>
      {answers.map((a, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl bg-surface p-3 ring-1 ring-line">
          <div className="flex gap-2">
            <TextInput
              aria-label={`الإجابة ${i + 1}`}
              placeholder="الإجابة"
              value={a.answer}
              maxLength={60}
              onChange={(e) => update(i, { answer: e.target.value })}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="حذف الإجابة"
              onClick={() => onChange(answers.length > 1 ? answers.filter((_, j) => j !== i) : [{ answer: '', aliases: [] }])}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
          <ChipsInput values={a.aliases} onChange={(aliases) => update(i, { aliases })} placeholder="صيغة بديلة…" />
        </div>
      ))}
      {!single && <Button size="sm" variant="secondary" className="self-start" onClick={() => onChange([...answers, { answer: '', aliases: [] }])}>
        <Plus className="size-4" aria-hidden /> إجابة أخرى
      </Button>}
      {error && (
        <span role="alert" className="text-sm text-error">
          {error}
        </span>
      )}
    </fieldset>
  )
}

function ChipsInput({ values, onChange, placeholder }: { values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [text, setText] = useState('')
  const add = () => {
    const v = text.trim()
    if (v && !values.includes(v)) onChange([...values, v])
    setText('')
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {values.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded-full bg-bg px-2 py-1 text-sm ring-1 ring-line">
          {v}
          <button type="button" aria-label={`إزالة ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ))}
      <input
        value={text}
        maxLength={60}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
            e.preventDefault()
            add()
          }
        }}
        onBlur={add}
        className="min-h-9 min-w-32 flex-1 rounded-lg bg-transparent px-2 text-sm outline-none"
      />
    </div>
  )
}

function OptionsEditor({ options, onChange, error, title, min = 2, max = 6 }: {
  options: string[]
  onChange: (o: string[]) => void
  error?: string
  title?: string
  min?: number
  max?: number
}) {
  const rows = [...options, ...Array.from({ length: Math.max(0, min - options.length) }, () => '')]
  const word = title ? 'الكلمة' : 'الخيار'
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-ink-soft">{title ?? 'الخيارات (من ٢ إلى ٦) — لا توجد إجابة صحيحة'}</legend>
      {rows.map((o, i) => (
        <div key={i} className="flex gap-2">
          <TextInput
            aria-label={`${word} ${i + 1}`}
            value={o}
            maxLength={60}
            onChange={(e) => onChange(rows.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <Button
            variant="ghost"
            size="icon"
            aria-label={`حذف ${word}`}
            disabled={rows.length <= min}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      ))}
      {rows.length < max && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => onChange([...rows, ''])}>
          <Plus className="size-4" aria-hidden /> {title ? 'كلمة أخرى' : 'خيار آخر'}
        </Button>
      )}
      {error && (
        <span role="alert" className="text-sm text-error">
          {error}
        </span>
      )}
    </fieldset>
  )
}

/** How players will see the question (no answer shown). */
function Preview({ d, accent }: { d: Draft; accent: string }) {
  const [depth, setDepth] = useState(1)
  const [sample, setSample] = useState(0)
  const options = useMemo(() => d.options.filter((o) => o.trim()), [d.options])
  if (d.game_type === 'who_am_i') {
    const pool = [d.prompt, ...d.options.slice(1)]
    return <aside className="flex flex-col gap-3 rounded-2xl bg-bg p-4 lg:sticky lg:top-0 lg:self-start">
      <span className="text-sm font-semibold">معاينة اللاعب</span>
      <span className="self-start rounded-full bg-[#95d7ff] px-3 py-1">{d.options[0] || 'التصنيف'}</span>
      {Array.from({length:depth}, (_,i) => <div key={i} className="rounded-xl bg-surface p-3">
        <b className="text-xs">{['٣ نقاط','نقطتين','نقطة'][i]}</b>
        <p className="wrap-anywhere">{pool[i*3 + sample] || 'التلميح لسه فاضي'}</p>
      </div>)}
      {depth < 3 && <Button type="button" variant="secondary" onClick={() => setDepth(depth+1)}>اكشف تلميح</Button>}
      <Button type="button" variant="ghost" onClick={() => { setDepth(1); setSample((sample+1)%3) }}>جرّب مجموعة تانية</Button>
    </aside>
  }
  return (
    <aside className="flex flex-col gap-2">
      <span className="text-sm font-medium text-ink-soft">معاينة كما يراها اللاعب</span>
      <div className="flex flex-col gap-3 rounded-3xl p-3" style={{ backgroundColor: `color-mix(in oklab, ${accent} 14%, var(--color-bg))` }}>
        <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4 shadow-(--shadow-card)">
          <div className="flex gap-1.5 text-[11px]">
            <span className="rounded-full bg-bg px-2 py-0.5 ring-1 ring-line">{DIFFICULTY_LABEL[d.difficulty]}</span>
          </div>
          <p className={cn('text-lg leading-relaxed font-bold', !d.prompt.trim() && 'text-ink-soft/50')}>
            {d.prompt.trim() || 'نص السؤال يظهر هنا'}
          </p>
        </div>
        {d.game_type === 'closest' && (
          <div className="rounded-2xl bg-surface p-3 text-center ring-1 ring-line">
            <span className="text-xs text-ink-soft">إجابتك{d.numeric_unit ? ` (${d.numeric_unit})` : ''}</span>
            <p className="num text-2xl font-bold text-ink-soft/40">0</p>
          </div>
        )}
        {(d.game_type === 'unique_answer' || d.game_type === 'common') && (
          <div className="rounded-2xl bg-surface p-3 text-center text-sm text-ink-soft/60 ring-1 ring-line">اكتب إجابتك…</div>
        )}
        {d.game_type === 'common' && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {(options.length ? options : ['كلمة', 'كلمة', 'كلمة', 'كلمة']).map((o, i) => (
              <span key={i} className="rounded-xl bg-primary/25 px-3 py-1.5 text-sm font-bold ring-1 ring-line">{o}</span>
            ))}
          </div>
        )}
        {d.game_type === 'majority' && (
          <div className="flex flex-col gap-1.5">
            {(options.length ? options : ['خيار', 'خيار']).map((o, i) => (
              <span key={i} className="rounded-xl bg-surface px-3 py-2 text-sm ring-1 ring-line">
                {o}
              </span>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
