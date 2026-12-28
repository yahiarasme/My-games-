import { CelebrationThumb } from '@/celebration/Celebration'
import { EntranceThumb } from '@/entrance/Entrance'
import { useCallback, useEffect, useState } from 'react'
import { AvatarFrame } from '@/components/AvatarFrame'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { digits } from '@/economy/ui/digits'
import { CollectionSticker, type CollectionKind } from '@/components/stickers/CollectionSticker'
import { adminApi } from './adminApi'
import { toForm, validate, type Form } from './catalogRules'
import type { CatalogRow } from './types'
import { Banner, Empty, Field, Segmented, TextInput } from './ui'

function Preview({ sku, slot, size }: { sku: string; slot: string; size: 'sm' | 'md' }) {
  if (slot === 'entrance') return <EntranceThumb sku={sku} size={64} />
  if (slot === 'celebration') return <CelebrationThumb sku={sku} size={64} />
  if (slot === 'reaction') return <div className={size === 'md' ? 'size-20' : 'size-16'}><CollectionSticker kind={sku.replace('reaction-', '') as CollectionKind} /></div>
  return (
    <AvatarFrame frameId={sku}>
      <PlayerAvatar avatar="cream" seed={sku} size={size} />
    </AvatarFrame>
  )
}

export function Catalog() {
  const [rows, setRows] = useState<CatalogRow[] | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<'all' | 'frame' | 'title' | 'reaction' | 'entrance' | 'celebration'>('all')

  const load = useCallback(() => {
    adminApi.listCatalog().then(setRows).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])

  const current = form && rows ? rows.find((r) => r.sku === form.sku) : undefined
  const errors = form ? validate(form) : {}
  const invalid = Object.keys(errors).length > 0

  const save = async () => {
    if (!form || !current || invalid || busy) return
    setBusy(true)
    setError(null)
    try {
      const r = await adminApi.updateCatalogItem({
        sku: form.sku, name: form.name.trim(), price: Number(form.price), active: form.active, sort_order: Number(form.sort_order),
      })
      setNotice(r.version !== current.version
        ? `تم الحفظ. السعر الجديد ${digits(r.price)} فكّة والإصدار ${digits(r.version)}. اللي فتح الكشك بالسعر القديم هيشوف رسالة تحديث السعر.`
        : 'تم الحفظ.')
      setForm(null)
      load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const priceChanged = !!form && !!current && !errors.price && Number(form.price) !== current.price
  const retiring = !!form && !!current && current.active && !form.active

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold">الكشك</h1>
      <Banner>
        هنا بتغيّر اسم الإطار أو اللقب أو الستيكر وسعره وظهوره في الكشك. العناصر الجديدة بتتضاف مع الكود لأن الرسمة جزء من التطبيق، والستيكرات المجانية التلاتة ثابتة ومش بتتعدّل. الكشك نفسه لسه مقفول
        للاعبين لحد ما يتفتح من الداتابيز، فالتعديل هنا آمن.
      </Banner>
      {notice && <Banner tone="success">{notice}</Banner>}
      {error && <Banner tone="error">{error}</Banner>}

      {form && current && (
        <Card className="flex flex-col gap-4">
          <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
            <div className="flex items-center gap-4">
              <div className="grid size-24 place-items-center" aria-label="معاينة الإطار على الصورة">
                <Preview sku={form.sku} slot={current.slot} size="md" />
              </div>
              <div>
                <p className="font-bold">{form.name.trim() || current.name}</p>
                <p className="text-sm text-ink-soft" dir="ltr">{form.sku}</p>
                <p className="text-sm">
                  السعر في الكشك: <span className="num font-bold">{errors.price ? '—' : digits(Number(form.price))}</span> فكّة
                </p>
              </div>
            </div>
            <Field label="الاسم" error={errors.name}>
              <TextInput value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="السعر بالفكّة" error={errors.price} hint="السعر الجديد بيسري على المشتريات الجاية بس. اللي اشترى قبل كده بيحتفظ بالإطار.">
              <TextInput inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label="الظهور في الكشك">
              <Segmented
                label="الظهور"
                value={form.active ? 'on' : 'off'}
                onChange={(v) => setForm({ ...form, active: v === 'on' })}
                options={[{ value: 'on', label: 'ظاهر' }, { value: 'off', label: 'متقاعد' }]}
              />
            </Field>
            <Field label="الترتيب" error={errors.sort_order} hint="الأصغر بيظهر الأول.">
              <TextInput inputMode="numeric" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
            </Field>
            {priceChanged && (
              <Banner>
                السعر هيتغيّر من <span className="num">{digits(current.price)}</span> إلى <span className="num">{digits(Number(form.price))}</span> فكّة.
                عدد اللي اشتروه: <span className="num">{digits(current.owners)}</span>.
              </Banner>
            )}
            {retiring && (
              <Banner>
                الإطار هيختفي من الكشك ومحدش جديد يقدر يشتريه. اللي معاه ({digits(current.owners)}) يفضل معاه ويقدر يلبسه ويظهر في مقتنياته.
              </Banner>
            )}
            <div className="flex gap-2">
              <Button size="md" onClick={save} disabled={busy || invalid}>حفظ</Button>
              <Button size="md" variant="secondary" onClick={() => setForm(null)}>إلغاء</Button>
            </div>
          </fieldset>
        </Card>
      )}

      <Segmented
        label="النوع"
        value={filter}
        onChange={(v) => setFilter(v as typeof filter)}
        options={[{ value: 'all', label: 'الكل' }, { value: 'frame', label: 'إطارات' }, { value: 'title', label: 'ألقاب' }, { value: 'reaction', label: 'ستيكرات' }, { value: 'entrance', label: 'دخلات' }, { value: 'celebration', label: 'احتفالات' }]}
      />
      {!rows ? (
        <p className="text-ink-soft">جارٍ التحميل…</p>
      ) : rows.length === 0 ? (
        <Empty>مفيش إطارات.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.filter((r) => filter === 'all' || r.slot === filter).map((r) => (
            <Card key={r.sku} className="flex items-center gap-3">
              <div className="grid size-20 shrink-0 place-items-center">
                <Preview sku={r.sku} slot={r.slot} size="sm" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold">{r.name}</span>
                  <span className={r.active ? 'text-sm text-success' : 'text-sm text-ink-soft'}>{r.active ? 'ظاهر' : 'متقاعد'}</span>
                </div>
                <p className="text-sm">
                  <span className="num font-bold">{digits(r.price)}</span> فكّة · إصدار <span className="num">{digits(r.version)}</span>
                </p>
                <p className="text-sm text-ink-soft">
                  اشتراه <span className="num">{digits(r.owners)}</span> · لابسه <span className="num">{digits(r.equipped)}</span>
                  {r.equipped_slots && (
                    <> (خانة ١: <span className="num">{digits(r.equipped_slots['1'])}</span> · ٢: <span className="num">{digits(r.equipped_slots['2'])}</span> · ٣: <span className="num">{digits(r.equipped_slots['3'])}</span>)</>
                  )}
                </p>
                <div>
                  <Button size="sm" variant="secondary" onClick={() => { setNotice(null); setError(null); setForm(toForm(r)) }}>تعديل</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
