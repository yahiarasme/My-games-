import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { GameLibrary, GameInfo } from '@/components/GameLibrary'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { GAMES } from '@/games/registry'
import type { GameForm, GameTypeId, LibraryGame } from '@/lib/types'
import { adminApi } from './adminApi'
import type { PackRow, QuestionFilters } from './types'
import { Banner, Field, Segmented, Select, StatusChip, TextArea, TextInput } from './ui'

const empty: GameForm = {
  name: '',
  author: 'لَمّة',
  description: '',
  cover: null,
  status: 'draft',
  game_type: 'closest',
  pack_id: 'new',
}

// Store a small re-encoded square thumbnail, never the original or its metadata.
async function thumbnail(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error('اختر صورة PNG أو JPG أو WebP بحجم لا يتجاوز 8 ميجابايت.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('تعذّر فتح الصورة.')
  })
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 320
    const ctx = canvas.getContext('2d')!
    const side = Math.min(bitmap.width, bitmap.height)
    ctx.fillStyle = '#f7f5ef'
    ctx.fillRect(0, 0, 320, 320)
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 320, 320)
    for (const quality of [0.85, 0.65, 0.45, 0.25]) {
      const data = canvas.toDataURL('image/jpeg', quality)
      if (data.length <= 70000) return data
    }
    throw new Error('جرّب صورة أصغر.')
  } finally {
    bitmap.close()
  }
}

export function Games({ onOpen }: { onOpen: (filters: QuestionFilters) => void }) {
  const [form, setForm] = useState<GameForm | null>(null)
  const [linkedPacks, setLinkedPacks] = useState<string | null>(null)
  const [packs, setPacks] = useState<PackRow[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    adminApi
      .listPacks()
      .then(setPacks)
      .catch((e) => setError(e.message))
  }, [notice])

  function edit(game?: LibraryGame) {
    setError('')
    setNotice('')
    setLinkedPacks(game?.has_extra_packs ? game.pack_name : null)
    if (!game) setForm(empty)
    else {
      const { id, name, author, description, cover, status, game_type, pack_id } = game
      setForm({ id, name, author, description, cover, status, game_type, pack_id })
    }
    window.scrollTo(0, 0)
  }

  async function save() {
    if (!form || busy) return
    setBusy(true)
    setError('')
    try {
      await adminApi.saveGame(form)
      setForm(null)
      setNotice('تم حفظ اللعبة. تظهر للمضيف بعد نشرها وتوفّر أسئلة قابلة للعب.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (form)
    return (
      <Card className="mx-auto w-full max-w-xl">
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
          <h1 className="text-xl font-bold">{form.id ? 'تعديل اللعبة' : 'لعبة جديدة'}</h1>
          <div className="flex flex-wrap items-center gap-3">
            {form.cover && <img alt="معاينة الغلاف" src={form.cover} className="size-24 rounded-3xl" />}
            <Field label="صورة اللعبة" hint="غلاف مربع · JPG أو PNG أو WebP حتى 8 ميجابايت" className="min-w-0">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="w-full text-sm file:me-2 file:rounded-xl file:bg-bg file:p-3"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setBusy(true)
                  setError('')
                  try {
                    setForm({ ...form, cover: await thumbnail(file) })
                  } catch (err) {
                    setError((err as Error).message)
                  } finally {
                    setBusy(false)
                  }
                }}
              />
            </Field>
            {form.cover && (
              <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, cover: null })}>
                إزالة الصورة
              </Button>
            )}
          </div>
          <Field label="اسم اللعبة">
            <TextInput maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="اسم المؤلف">
            <TextInput maxLength={50} value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} />
          </Field>
          <Field label="وصف اللعبة">
            <TextArea
              maxLength={400}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="طريقة اللعب">
            <Select disabled={!!linkedPacks} value={form.game_type} onChange={(e) => setForm({ ...form, game_type: e.target.value as GameTypeId })}>
              {GAMES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                  {g.id === 'who_am_i' ? ' · للأدمن بس' : g.available ? '' : ' · قيد التطوير'}
                </option>
              ))}
            </Select>
          </Field>
          {linkedPacks ? (
            <Field label="حزم الأسئلة" hint="اللعبة بتسحب الأسئلة المنشورة من الحزمتين مع بعض.">
              <p className="text-sm">{linkedPacks}</p>
            </Field>
          ) : (
            <Field
              label="مصدر الأسئلة"
              hint="تظهر الأسئلة المنشورة من طريقة اللعب المختارة فقط. الحزمة الجديدة تُنشر تلقائيًا وتبقى اللعبة حسب حالتها."
            >
              <Select value={form.pack_id ?? ''} onChange={(e) => setForm({ ...form, pack_id: e.target.value || null })}>
                <option value="new">إنشاء حزمة بنفس اسم اللعبة</option>
                <option value="">الأسئلة بدون حزمة</option>
                {packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.status !== 'published' ? ' · غير منشورة' : ''}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Segmented
            label="حالة اللعبة"
            value={form.status}
            options={[
              { value: 'draft', label: 'مسودة' },
              { value: 'published', label: 'منشورة' },
              { value: 'archived', label: 'مؤرشفة' },
            ]}
            onChange={(status) => setForm({ ...form, status })}
          />
          {error && <Banner tone="error">{error}</Banner>}
          <div className="flex gap-2">
            <Button
              size="md"
              onClick={save}
              disabled={busy || !form.name.trim() || !form.author.trim() || !form.description.trim()}
            >
              حفظ اللعبة
            </Button>
            <Button
              size="md"
              variant="ghost"
              onClick={() => {
                setError('')
                setForm(null)
              }}
            >
              إلغاء
            </Button>
          </div>
        </fieldset>
      </Card>
    )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">مكتبة الألعاب</h1>
        <Button size="md" onClick={() => edit()}>
          <Plus size={18} />
          لعبة جديدة
        </Button>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
      {notice && <Banner>{notice}</Banner>}
      <GameLibrary
        admin
        load={adminApi.library}
        render={(game) => (
          <Card key={game.id} className="flex min-w-0 flex-col gap-3">
            <GameInfo game={game} detail />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <StatusChip status={game.status} />
              {game.pack_name ?? 'أسئلة بدون حزمة'}
            </div>
            {!game.is_enabled ? (
              <Banner>طريقة اللعب قيد التطوير.</Banner>
            ) : game.pack_status && game.pack_status !== 'published' ? (
              <Banner>انشر الحزمة لإتاحة أسئلتها.</Banner>
            ) : (
              !game.questions && <Banner>أضف أسئلة منشورة لتظهر اللعبة في المكتبة.</Banner>
            )}
            <div className="mt-auto flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => edit(game)}>
                تعديل اللعبة
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onOpen(game.has_extra_packs
                  ? { game_type: game.game_type }
                  : { game_type: game.game_type, pack_id: game.pack_id ?? 'none' })}
              >
                إدارة الأسئلة
              </Button>
            </div>
          </Card>
        )}
      />
    </div>
  )
}
