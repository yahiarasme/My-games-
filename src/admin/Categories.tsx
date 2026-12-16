import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { adminApi } from './adminApi'
import type { CategoryRow } from './types'
import { Banner, Empty, TextInput } from './ui'

export function Categories({ onOpen }: { onOpen: (category: string) => void }) {
  const [rows, setRows] = useState<CategoryRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    adminApi.listCategories().then(setRows).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      load()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const rename = async (old: string) => {
    const target = editName.trim()
    if (!target || target === old) return setEditing(null)
    const merging = rows?.some((r) => r.name === target)
    if (merging && !window.confirm(`التصنيف «${target}» موجود. دمج «${old}» فيه ونقل كل أسئلته؟`)) return
    if (await run(() => adminApi.saveCategory(old, target))) setEditing(null)
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">التصنيفات</h1>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (newName.trim() && (await run(() => adminApi.saveCategory(null, newName.trim())))) setNewName('')
        }}
      >
        <TextInput value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} placeholder="تصنيف جديد" aria-label="اسم التصنيف الجديد" />
        <Button type="submit" size="md" disabled={busy || !newName.trim()}>
          <Plus className="size-4" aria-hidden /> إضافة
        </Button>
      </form>
      {error && <Banner tone="error">{error}</Banner>}
      {!rows ? (
        <p className="text-ink-soft">جارٍ التحميل…</p>
      ) : rows.length === 0 ? (
        <Empty>لا توجد تصنيفات بعد.</Empty>
      ) : (
        <ul className="overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
          {rows.map((c) => (
            <li key={c.name} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
              {editing === c.name ? (
                <form
                  className="flex flex-1 gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void rename(c.name)
                  }}
                >
                  <TextInput value={editName} maxLength={40} autoFocus onChange={(e) => setEditName(e.target.value)} aria-label="الاسم الجديد" />
                  <Button type="submit" size="icon" variant="secondary" aria-label="حفظ" disabled={busy}>
                    <Check className="size-4" aria-hidden />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="إلغاء" onClick={() => setEditing(null)}>
                    <X className="size-4" aria-hidden />
                  </Button>
                </form>
              ) : (
                <>
                  <button type="button" className="flex flex-1 flex-col text-start" onClick={() => onOpen(c.name)}>
                    <span className="font-medium">{c.name}</span>
                    <span className="text-xs text-ink-soft">
                      <span className="num">{c.questions}</span> سؤال · <span className="num">{c.published}</span> منشور
                    </span>
                  </button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`إعادة تسمية ${c.name}`}
                    onClick={() => {
                      setEditing(c.name)
                      setEditName(c.name)
                    }}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`حذف ${c.name}`}
                    disabled={busy || c.questions > 0}
                    title={c.questions > 0 ? 'فيه أسئلة: ادمجه في تصنيف آخر بدلًا من الحذف' : undefined}
                    onClick={() => window.confirm(`حذف التصنيف «${c.name}»؟`) && void run(() => adminApi.deleteCategory(c.name))}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-ink-soft">لدمج تصنيفين: أعد تسمية أحدهما باسم الآخر.</p>
    </div>
  )
}
