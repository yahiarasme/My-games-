import { Download, FileUp } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { GAMES } from '@/games/registry'
import { adminApi, download } from './adminApi'
import { csvToQuestions, questionsToCsv, TEMPLATE_CSV } from './csv'
import { FIELD_LABEL, type ImportResult, type QuestionInput } from './types'
import { Banner, Field, Select } from './ui'

export function ImportExport({ onDone }: { onDone: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">استيراد وتصدير</h1>
      <Importer onDone={onDone} />
      <Exporter />
    </div>
  )
}

function Importer({ onDone }: { onDone: () => void }) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<QuestionInput[]>([])
  const [check, setCheck] = useState<ImportResult | null>(null)
  const [done, setDone] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (file: File) => {
    setFileName(file.name)
    setCheck(null)
    setDone(null)
    setError(null)
    const text = await file.text()
    if (text.includes('�')) {
      setError('الملف ليس بترميز UTF-8. من Excel اختر «CSV UTF-8» عند الحفظ.')
      return
    }
    const parsed = csvToQuestions(text)
    if (parsed.missing.length) {
      setError(`أعمدة ناقصة في الملف: ${parsed.missing.join('، ')}. نزّل القالب وانسخ عناوينه.`)
      return
    }
    if (parsed.rows.length === 0) {
      setError('الملف لا يحتوي على أسئلة.')
      return
    }
    setRows(parsed.rows)
    setBusy(true)
    try {
      setCheck(await adminApi.importQuestions(parsed.rows, false))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const commit = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await adminApi.importQuestions(rows, true)
      if (res.errors.length) setCheck(res)
      else setDone(res.imported)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const errorRows = new Set(check?.errors.map((e) => e.row))

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">استيراد أسئلة من CSV</h2>
        <Button size="sm" variant="secondary" onClick={() => download('lamma-questions-template.csv', TEMPLATE_CSV)}>
          <Download className="size-4" aria-hidden /> تنزيل القالب
        </Button>
      </div>
      <ul className="list-disc space-y-1 ps-5 text-sm text-ink-soft">
        <li>
          عمود <code className="rounded bg-bg px-1 font-sans text-ink">game_type</code>: closest أو unique_answer أو majority (أو الاسم العربي للعبة).
        </li>
        <li>
          القوائم تُفصل بـ <code className="rounded bg-bg px-1 font-sans text-ink">|</code>: الإجابات المقبولة والخيارات. الصيغ البديلة: <code className="rounded bg-bg px-1 font-sans text-ink">مصر=جمهورية مصر;أم الدنيا|السعودية=المملكة</code>
        </li>
        <li>لن يُحفظ أي سؤال حتى تكون كل الصفوف سليمة. التصنيفات والحزم الجديدة تُنشأ تلقائيًا.</li>
      </ul>

      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-bg p-6 text-center hover:border-ink-soft">
        <FileUp className="size-6 text-ink-soft" aria-hidden />
        <span className="font-medium">{fileName ?? 'اختر ملف CSV'}</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onFile(f)
            e.target.value = ''
          }}
        />
      </label>

      {busy && <p className="text-sm text-ink-soft">جارٍ الفحص…</p>}
      {error && <Banner tone="error">{error}</Banner>}
      {done !== null && (
        <Banner tone="success">
          تم استيراد <span className="num">{done}</span> سؤال.{' '}
          <button type="button" className="font-semibold underline" onClick={onDone}>
            عرض الأسئلة
          </button>
        </Banner>
      )}

      {check && done === null && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-3 text-sm">
            <span>
              الصفوف: <span className="num font-bold">{check.total}</span>
            </span>
            <span>
              سليمة: <span className="num font-bold text-success">{check.valid}</span>
            </span>
            <span>
              أخطاء: <span className="num font-bold text-error">{check.errors.length}</span>
            </span>
          </div>
          {(check.new_categories.length > 0 || check.new_packs.length > 0) && (
            <Banner>
              {check.new_categories.length > 0 && <>تصنيفات جديدة ستُنشأ: {check.new_categories.join('، ')}. </>}
              {check.new_packs.length > 0 && <>حزم جديدة ستُنشأ (كمسودة): {check.new_packs.join('، ')}.</>}
            </Banner>
          )}
          {check.errors.length > 0 && (
            <div className="overflow-x-auto rounded-xl ring-1 ring-line">
              <table className="w-full text-sm">
                <thead className="bg-bg text-ink-soft">
                  <tr>
                    <th className="px-3 py-2 text-start font-medium">الصف</th>
                    <th className="px-3 py-2 text-start font-medium">الحقل</th>
                    <th className="px-3 py-2 text-start font-medium">المشكلة</th>
                    <th className="px-3 py-2 text-start font-medium">السؤال</th>
                  </tr>
                </thead>
                <tbody>
                  {check.errors.map((e, i) => (
                    <tr key={i} className="border-t border-line">
                      {/* +1: the header is row 1 in the spreadsheet */}
                      <td className="num px-3 py-2">{(e.row ?? 0) + 1}</td>
                      <td className="px-3 py-2">{FIELD_LABEL[e.field] ?? e.field}</td>
                      <td className="px-3 py-2 text-error">{e.message}</td>
                      <td className="max-w-64 truncate px-3 py-2 text-ink-soft">{rows[(e.row ?? 1) - 1]?.prompt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-ink-soft">
            {errorRows.size > 0 ? 'صحّح الصفوف في الملف ثم اختره مرة أخرى.' : 'كل الصفوف سليمة.'}
          </p>
          <Button size="md" onClick={commit} disabled={busy || check.errors.length > 0 || check.valid === 0} className="self-start">
            استيراد <span className="num">{check.valid}</span> سؤال
          </Button>
        </div>
      )}
    </Card>
  )
}

function Exporter() {
  const [game, setGame] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const { rows } = await adminApi.listQuestions({ game_type: game || undefined, status: status || undefined }, 5000, 0)
      download(`lamma-questions-${new Date().toISOString().slice(0, 10)}.csv`, questionsToCsv(rows))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-bold">تصدير الأسئلة إلى CSV</h2>
      <p className="text-sm text-ink-soft">نفس صيغة الاستيراد، ومعها الإجابات. احفظه في مكان آمن ولا تشاركه مع اللاعبين.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="اللعبة">
          <Select value={game} onChange={(e) => setGame(e.target.value)}>
            <option value="">كل الألعاب</option>
            {GAMES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="الحالة">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">كل الحالات</option>
            <option value="published">منشور</option>
            <option value="draft">مسودة</option>
            <option value="archived">مؤرشف</option>
          </Select>
        </Field>
        <div className="flex items-end">
          <Button size="md" variant="secondary" onClick={run} disabled={busy} block>
            <Download className="size-4" aria-hidden /> تصدير
          </Button>
        </div>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
    </Card>
  )
}
