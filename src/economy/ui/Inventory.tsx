import { TUKTUK } from '@/entrance/arrivals'
import { TukArt } from '@/entrance/Entrance'
import { StickerSound } from './StickerSound'
import { useState } from 'react'
import type { ReactionKind } from '@/lib/types'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isReactionId } from '@/economy/reactions'
import { useStickers } from '@/economy/stickerStore'
import { FAKKA_ON } from '@/economy/fakka'
import { isTitleId } from '@/economy/titles'
import { cn } from '@/lib/cn'
import { KioskIcon } from './KioskIcon'
import { BalanceChip } from './Shop'
import { FramedAvatar } from './FrameTile'
import { TitleTag } from '@/components/TitleTag'
import { StickerTile } from './StickerSheet'
import { DragGhost, DragHandle, useDropTarget } from './StickerDrag'
import { replaceSticker } from '@/economy/stickerStore'
import { errorMessage } from '@/lib/errors'
import { openStickerSheet, wantShopTab } from './stickerSheet'
import { useShop } from './shopStore'

export function Inventory() {
  const s = useShop()
  const { equipped, title, owned } = s.shop
  const frames = owned.filter(id => id !== TUKTUK && !isTitleId(id) && !isReactionId(id))
  const titles = owned.filter(isTitleId)
  const st = useStickers()
  // A replacement made while this screen is open pops once; coming back later does not replay it.
  const [seenChange] = useState(st.changed?.at)
  const dropOn = useDropTarget()
  const [dragError, setDragError] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const dropped = async (slot: 1 | 2 | 3, kind: ReactionKind) => {
    if (moving) return
    setMoving(true)
    setDragError(null)
    try { await replaceSticker(slot, kind) } catch (e) { setDragError(errorMessage(e)) } finally { setMoving(false) }
  }
  const rest = st.owned.filter(o => o.equipped_slot === null)
  return (
    <>
      <header className="flex items-center justify-between gap-2 pt-1">
        <Button variant="ghost" size="sm" onClick={() => s.setView('shop')}><ArrowRight size={18} /><KioskIcon size={24} />الكشك</Button>
        <BalanceChip />
      </header>
      <h1 className="text-2xl font-extrabold">مقتنياتي</h1>
      {s.error && <p role="alert" className="rounded-xl bg-white p-3 text-sm font-semibold text-error">{s.error}</p>}
      <ul className="flex flex-col gap-3">
        <Row id={null} name="صورتي من غير إطار" note="الأساسي ومجاني" active={equipped === null} pending={s.pending}
          action={equipped === null ? null : { label: 'البس من غير إطار', run: () => s.removeFrame() }} />
        {frames.map(id => (
          <Row key={id} id={id} name={s.nameOf(id)} note="ملكك" active={equipped === id} pending={s.pending}
            action={equipped === id ? { label: 'شيل الإطار', run: () => s.removeFrame() }
              : { label: equipped ? 'غيّر لده' : 'البسه', run: () => s.equipFrame(id) }} />
        ))}
      </ul>
      {frames.length === 0 && (
        <div className="rounded-2xl bg-white p-5 text-center">
          <p className="font-bold">لسه معاكش إطارات</p>
          <p className="mt-1 mb-3 text-sm text-ink-soft">اشتري أول إطار من الكشك وهيظهر هنا.</p>
          <Button variant="secondary" size="md" onClick={() => s.setView('shop')}>روح للكشك</Button>
        </div>
      )}
      <h2 className="pt-2 text-lg font-extrabold">ألقابي</h2>
      {titles.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink-soft">لسه معاكش ألقاب. تلاقي ألقاب في الكشك بـ ٥٠ فكّة.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {titles.map(id => (
            <li key={id} className={cn('flex items-center gap-3 rounded-2xl bg-white p-3 ps-4 pe-4 ring-2', title === id ? 'ring-ink' : 'ring-line')}>
              <div className="min-w-0 flex-1">
                <TitleTag title={{ sku: id, name: s.nameOf(id) }} className="text-base" />
                {title === id && <span className="mt-1 flex items-center gap-1 text-xs font-bold text-success"><Check size={14} />لابسه دلوقتي</span>}
              </div>
              <Button size="sm" variant={title === id ? 'secondary' : 'primary'} disabled={s.pending}
                onClick={() => (title === id ? s.removeTitle() : s.equipTitle(id))}>{title === id ? 'شيل اللقب' : 'البسه'}</Button>
            </li>
          ))}
        </ul>
      )}
      {owned.includes(TUKTUK) && <>
        <h2 className="pt-2 text-lg font-extrabold">دخلة اللمّة</h2>
        <div className="flex items-center gap-2 rounded-2xl bg-white p-3 ring-2 ring-line">
          <button type="button" onClick={() => s.open(TUKTUK)} className="flex flex-1 items-center gap-2 text-start">
            <TukArt size={54} />
            <span>{s.nameOf(TUKTUK)}<small className="block text-ink-soft">جرّب الدخلة</small></span>
          </button>
          <Button size="sm" variant={s.shop.entrance ? 'secondary' : 'primary'} disabled={s.pending}
            onClick={() => s.setEntrance(s.shop.entrance ? null : TUKTUK)}>{s.shop.entrance ? 'وقّفها' : 'شغّلها'}</Button>
        </div>
      </>}
      <DragGhost />
      {FAKKA_ON && st.status === 'ready' && (
        <>
          <h2 className="pt-2 text-lg font-extrabold">استيكراتك في اللعب</h2>
          <ul className="grid grid-cols-3 gap-2">
            {st.equipped.map(e => (
              <li key={e.slot} className="relative" data-drop-slot={e.slot}>
                <StickerTile kind={e.kind} label={`${e.name}، اضغط تغيّره`} onClick={() => openStickerSheet({ slot: e.slot })} drop={dropOn === 'slot:' + e.slot}
                  pop={st.changed?.slot === e.slot && st.changed.kind === e.kind && st.changed.at !== seenChange}
                  className="pt-10 ring-ink" key={e.kind + (st.changed?.at ?? 0)} />
                <StickerSound key={e.kind} kind={e.kind} name={e.name} />
                <DragHandle kind={e.kind} slot={e.slot} label={`اسحب ${e.name} على استيكر من الباقي`} disabled={moving} onDrop={dropped} />
              </li>
            ))}
          </ul>
          {dragError && <p role="alert" className="rounded-xl bg-white p-3 text-sm font-semibold text-error">{dragError}</p>}
          <h2 className="pt-2 text-lg font-extrabold">باقي استيكراتك</h2>
          {rest.length === 0 ? (
            <div className="rounded-2xl bg-white p-5 text-center">
              <Button variant="secondary" size="md" onClick={() => { wantShopTab('reaction'); s.setView('shop') }}>اكتشف استيكرات جديدة</Button>
            </div>
          ) : (
            <ul className="grid grid-cols-3 gap-2">
              {rest.map(o => (
                <li key={o.kind} className="relative" data-drop-kind={o.kind}>
                  <StickerTile className="pt-10" kind={o.kind} onClick={() => openStickerSheet({ kind: o.kind })} drop={dropOn === 'kind:' + o.kind} />
                  <StickerSound key={o.kind} kind={o.kind} name={o.name} />
                  <DragHandle kind={o.kind} slot={null} label={`اسحب ${o.name} على استيكر من اللي لابسهم`} disabled={moving} onDrop={dropped} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}

function Row({ id, name, note, active, pending, action }: {
  id: string | null; name: string; note: string; active: boolean; pending: boolean
  action: { label: string; run: () => void } | null
}) {
  return (
    <li className={cn('flex items-center gap-3 rounded-2xl bg-white p-3 pe-4 ring-2', active ? 'ring-ink' : 'ring-line')}>
      <span className="m-2"><FramedAvatar frameId={id} /></span>
      <div className="min-w-0 flex-1">
        <strong className="block truncate text-sm">{name}</strong>
        {active
          ? <span className="inline-flex items-center gap-1 text-xs font-bold text-success"><Check size={14} />لابسه دلوقتي</span>
          : <span className="text-xs text-ink-soft">{note}</span>}
      </div>
      {action && <Button size="sm" variant={active ? 'secondary' : 'primary'} disabled={pending} onClick={action.run}>{action.label}</Button>}
    </li>
  )
}
