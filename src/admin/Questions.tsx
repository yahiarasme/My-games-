import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { GAMES, gameMeta } from '@/games/registry'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/numbers'
import { adminApi } from './adminApi'
import { QuestionEditor } from './QuestionEditor'
import type { AdminQuestion, CategoryRow, PackRow, QuestionFilters, QuestionStatus } from './types'
import { Banner, DifficultyChip, Empty, Select, StatusChip, TextInput } from './ui'

const PAGE = 50

function answerSummary(q: AdminQuestion): string {
  if (q.game_type === 'closest') return `${formatNumber(q.numeric_target)}${q.numeric_unit ? ` ${q.numeric_unit}` : ''}`
  if (q.game_type === 'unique_answer') return `${q.accepted_answers?.length ?? 0} إجابات مقبولة`
  return `${q.options?.length ?? 0} خيارات`
}

export function Questions({
  initialFilters,
  startNew,
  onStartConsumed,
}: {
  initialFilters: QuestionFilters
  startNew: boolean
  onStartConsumed: () => void
}) {
  const [filters, setFilters] = useState<QuestionFilters>(initialFilters)
  const [search, setSearch] = useState(initialFilters.search ?? '')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<{ total: number; rows: AdminQuestion[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<AdminQuestion | 'new' | null>(startNew ? 'new' : null)
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [packs, setPacks] = useState<PackRow[]>([])
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      setData(await adminApi.listQuestions(filters, PAGE, page * PAGE))
    } catch (e) {
      setError((e as Error).message)
    }
  }, [filters, page])

  const loadLookups = useCallback(() => {
    adminApi.listCategories().then(setCategories).catch(() => {})
    adminApi.listPacks().then(setPacks).catch(() => {})
  }, [])

  useEffect(() => {
    void load()
  }, [load])
  useEffect(loadLookups, [loadLookups])
  useEffect(() => {
    if (startNew) onStartConsumed()
  }, [startNew, onStartConsumed])

  // Debounced search.
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(0)
      setFilters((f) => ({ ...f, search: search.trim() || undefined }))
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const setFilter = (k: keyof QuestionFilters, v: string) => {
    setPage(0)
    setSelected(new Set())
    setFilters((f) => ({ ...f, [k]: v || undefined }))
  }

  const bulk = async (status: QuestionStatus) => {
    setBusy(true)
    try {
      await adminApi.setStatus([...selected], status)
      setSelected(new Set())
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const rows = data?.rows ?? []
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">
          الأسئلة {data && <span className="num text-ink-soft">({data.total})</span>}
        </h1>
        <Button size="md" onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden /> سؤال جديد
        </Button>
      </div>

      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <label className="relative sm:col-span-3 lg:col-span-2">
          <span className="sr-only">بحث</span>
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" aria-hidden />
          <TextInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث في نص السؤال أو التصنيف" className="ps-9" />
        </label>
        <Select aria-label="اللعبة" value={filters.game_type ?? ''} onChange={(e) => setFilter('game_type', e.target.value)}>
          <option value="">كل الألعاب</option>
          {GAMES.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <Select aria-label="التصنيف" value={filters.category ?? ''} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">كل التصنيفات</option>
          {categories.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select aria-label="الحالة" value={filters.status ?? ''} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="">كل الحالات</option>
          <option value="published">منشور</option>
          <option value="draft">مسودة</option>
          <option value="archived">مؤرشف</option>
        </Select>
        <Select aria-label="الحزمة" value={filters.pack_id ?? ''} onChange={(e) => setFilter('pack_id', e.target.value)}>
          <option value="">كل الحزم</option>
          <option value="none">بدون حزمة</option>
          {packs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>

      {selected.size > 0 && (
        <div className="sticky top-28 z-10 flex flex-wrap items-center gap-2 rounded-2xl bg-ink px-4 py-2 text-white">
          <span className="text-sm">
            تم تحديد <span className="num">{selected.size}</span>
          </span>
          <span className="flex-1" />
          <Button size="sm" variant="primary" disabled={busy} onClick={() => bulk('published')}>
            نشر
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => bulk('draft')}>
            مسودة
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => bulk('archived')}>
            أرشفة
          </Button>
        </div>
      )}

      {error && <Banner tone="error">{error}</Banner>}
      {!data ? (
        <p className="text-ink-soft">جارٍ التحميل…</p>
      ) : rows.length === 0 ? (
        <Empty>لا توجد أسئلة تطابق البحث.</Empty>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
          <div className="flex items-center gap-3 border-b border-line px-4 py-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              aria-label="تحديد الكل"
              className="size-4 accent-ink"
              checked={allSelected}
              onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
            />
            <span>السؤال</span>
          </div>
          <ul>
            {rows.map((q) => {
              const meta = gameMeta(q.game_type)
              return (
                <li key={q.id} className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-0 hover:bg-bg/60">
                  <input
                    type="checkbox"
                    aria-label={`تحديد: ${q.prompt}`}
                    className="mt-1 size-4 accent-ink"
                    checked={selected.has(q.id)}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s)
                        if (n.has(q.id)) n.delete(q.id)
                        else n.add(q.id)
                        return n
                      })
                    }
                  />
                  <button type="button" onClick={() => setEditing(q)} className="flex min-w-0 flex-1 flex-col gap-1.5 text-start">
                    <span className="line-clamp-2 font-medium">{q.prompt}</span>
                    <span className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: `color-mix(in oklab, ${meta.accent} 22%, white)` }}>
                        {meta.emoji} {meta.name}
                      </span>
                      <span className="rounded-full bg-bg px-2 py-0.5 ring-1 ring-line">{q.category}</span>
                      <DifficultyChip difficulty={q.difficulty} />
                      <StatusChip status={q.status} />
                      {q.pack_name && <span className="rounded-full bg-purple/15 px-2 py-0.5">📦 {q.pack_name}</span>}
                      <span className={cn('text-ink-soft', q.game_type === 'closest' && 'num')}>· {answerSummary(q)}</span>
                      {q.times_played > 0 && <span className="text-ink-soft">· لُعب {q.times_played} مرة</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="السابق">
            <ChevronRight className="size-4" aria-hidden />
          </Button>
          <span className="num text-sm">
            {page + 1} / {pages}
          </span>
          <Button size="sm" variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} aria-label="التالي">
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
        </div>
      )}

      {editing && (
        <QuestionEditor
          question={editing === 'new' ? null : editing}
          categories={categories}
          packs={packs}
          defaults={filters}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            void load()
            loadLookups()
          }}
        />
      )}
    </div>
  )
}
