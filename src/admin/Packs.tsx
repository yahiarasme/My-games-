import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { adminApi } from './adminApi'
import type { PackRow, QuestionStatus } from './types'
import { Banner, Empty, Field, Segmented, StatusChip, TextArea, TextInput } from './ui'

type Form = { id?: string; name: string; description: string; status: QuestionStatus }
const EMPTY: Form = { name: '', description: '', status: 'draft' }

export function Packs({ onOpen }: { onOpen: (packId: string) => void }) {
  const [rows, setRows] = useState<PackRow[] | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    adminApi.listPacks().then(setRows).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const save = async () => {
    if (!form) return
    setBusy(true)
    setError(null)
    try {
      await adminApi.savePack(form)
      setForm(null)
      load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (p: PackRow) => {
    if (!window.confirm(`حذف الحزمة «${p.name}»؟ الأسئلة نفسها لن تُحذف، ستصبح بدون حزمة.`)) return
    try {
      await adminApi.deletePack(p.id)
      load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">الحزم</h1>
        <Button size="md" onClick={() => setForm(EMPTY)}>
          <Plus className="size-4" aria-hidden /> حزمة جديدة
        </Button>
      </div>
      <Banner>
        الحزمة مجموعة أسئلة بموضوع واحد (مثلًا «رمضان» أو «كورة»). سؤال داخل حزمة لا يظهر في اللعب إلا إذا كانت الحزمة منشورة، فتقدر تجهّز حزمة كاملة
        وتنشرها مرة واحدة.
      </Banner>

      {form && (
        <Card className="flex flex-col gap-4">
          <Field label="اسم الحزمة">
            <TextInput value={form.name} maxLength={60} autoFocus onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="وصف (اختياري)">
            <TextArea value={form.description} maxLength={300} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label="الحالة">
            <Segmented
              label="الحالة"
              value={form.status}
              onChange={(status) => setForm({ ...form, status })}
              options={[
                { value: 'draft', label: 'مسودة' },
                { value: 'published', label: 'منشورة' },
                { value: 'archived', label: 'مؤرشفة' },
              ]}
            />
          </Field>
          <div className="flex gap-2">
            <Button size="md" onClick={save} disabled={busy || !form.name.trim()}>
              حفظ
            </Button>
            <Button size="md" variant="secondary" onClick={() => setForm(null)}>
              إلغاء
            </Button>
          </div>
        </Card>
      )}

      {error && <Banner tone="error">{error}</Banner>}
      {!rows ? (
        <p className="text-ink-soft">جارٍ التحميل…</p>
      ) : rows.length === 0 ? (
        <Empty>لا توجد حزم بعد.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((p) => (
            <Card key={p.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">📦 {p.name}</span>
                <StatusChip status={p.status} />
              </div>
              {p.description && <p className="text-sm text-ink-soft">{p.description}</p>}
              <p className="text-sm">
                <span className="num">{p.questions}</span> سؤال · <span className="num">{p.published}</span> منشور
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => onOpen(p.id)}>
                  عرض الأسئلة
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setForm({ id: p.id, name: p.name, description: p.description ?? '', status: p.status })}
                >
                  <Pencil className="size-4" aria-hidden /> تعديل
                </Button>
                <Button size="sm" variant="ghost" className="text-error" onClick={() => remove(p)}>
                  <Trash2 className="size-4" aria-hidden /> حذف
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
