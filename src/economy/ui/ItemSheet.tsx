import { EntrancePreview, EntranceThumb } from '@/entrance/Entrance'
import { getEntrance } from '@/entrance/registry'
import { CelebrationPreview, CelebrationThumb } from '@/celebration/Celebration'
import { getCelebration } from '@/celebration/registry'
import { StickerSound } from './StickerSound'
import { Unlock } from './Unlock'
import { Prize } from './Prize'
import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { navigate } from '@/lib/router'
import { getFrame } from '@/economy/frames'
import { getReaction, isReactionId } from '@/economy/reactions'
import { isTitleId } from '@/economy/titles'
import { missingFakka } from '@/economy/shopState'
import { Coin } from './Coin'
import { EarnCards } from './EarnCards'
import { digits } from './digits'
import { TitleTag } from '@/components/TitleTag'
import { CollectionSticker } from '@/components/stickers/CollectionSticker'
import { FramedAvatar } from './FrameTile'
import { RowPreview } from './RowPreview'
import { useShop } from './shopStore'
import { useStickers } from '@/economy/stickerStore'
import { openStickerSheet } from './stickerSheet'
import { flyIn, handOver, slideAway } from './sheetMotion'

/** One bottom sheet for the item, purchase confirmation, insufficient balance and earning methods. */
export function ItemSheet({ earn }: { earn?: { covered: boolean; content: ReactNode; /** Inside a room: go back to it instead of leaving for the home screen. */ backToRoom?: () => void } }) {
  const s = useShop()
  const stickers = useStickers()
  const ref = useRef<HTMLDialogElement>(null)
  // No price or balance to show until the first catalog answer arrives.
  const entrance = getEntrance(s.selected)
  const celebration = getCelebration(s.selected)
  /** An entrance or a celebration: the two shows share every sentence of this sheet but the nouns. */
  const show = entrance ?? celebration
  const isTitle = isTitleId(s.selected)
  const isReaction = isReactionId(s.selected)
  const frame = s.status === 'ready' && !show && !isTitle && !isReaction ? getFrame(s.selected) : undefined
  const titleName = s.status === 'ready' && (show || isTitle || isReaction) && s.selected ? s.nameOf(s.selected) : ''
  const item = frame ? { id: frame.id, name: frame.name } : titleName ? { id: s.selected!, name: titleName } : undefined
  const price = item ? s.priceOf(item.id) : 0
  const what = entrance ? 'الدخلة' : celebration ? 'الاحتفال' : isTitle ? 'اللقب' : isReaction ? 'الستيكر' : 'الإطار'
  const sticker = (size: string) => <span className={size}>{getReaction(item?.id) && <CollectionSticker kind={getReaction(item?.id)!.kind} />}</span>

  const covered = !!earn?.covered
  const has = !!item
  const id = item?.id
  useEffect(() => {
    const d = ref.current
    // A real ad closes the sheet to be visible. Bring it back when the ad ends.
    if (has && !covered && d && !d.open) {
      d.showModal()
      if (id) flyIn(d, id)
    }
    if (!has && d?.open) d.close()
  }, [has, covered, id])

  if (!item) return null
  const missing = missingFakka(s.shop.balance, price)
  const owned = s.shop.owned.includes(item.id)
  const stickerKind = getReaction(item.id)?.kind
  const equipped = s.shop.entrance === item.id || s.shop.celebration === item.id || s.shop.equipped === item.id || s.shop.title === item.id || (!!stickerKind && stickers.equipped.some(e => e.kind === stickerKind))
  // Hand over to the replacement sheet: the item sheet closes first so only one sheet is ever open.
  const useNow = () => { if (!stickerKind) return; handOver(); s.close(); openStickerSheet({ kind: stickerKind }) }
  const close = () => { if (!s.pending) slideAway(ref.current, s.close) }
  const wear = () => entrance ? s.setEntrance(item.id) : celebration ? s.setCelebration(item.id) : (isTitle ? s.equipTitle(item.id) : s.equipFrame(item.id))
  const takeOff = () => entrance ? s.setEntrance(null) : celebration ? s.setCelebration(null) : (isTitle ? s.removeTitle() : s.removeFrame())
  const after = s.shop.balance - price
  const earning = s.sheet === 'earn'

  return (
    <dialog
      ref={ref}
      aria-labelledby="item-title"
      className="sheet-up fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[94dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white text-ink backdrop:bg-ink/60"
      onCancel={e => { e.preventDefault(); close() }}
      onClick={e => { if (e.target === e.currentTarget) close() }}
    >
      <div className="px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <header className="flex items-center justify-between py-2">
          {earning ? (
            <Button variant="ghost" size="sm" onClick={() => s.setSheet('item')}><ArrowRight size={18} />رجوع لـ {item.name}</Button>
          ) : <h2 id="item-title" className="text-xl font-bold">{item.name}</h2>}
          <Button aria-label="اقفل" size="icon" variant="ghost" onClick={close}><X /></Button>
        </header>

        {earning ? (
          <section aria-label="طرق جمع فكّة">
            <p className="text-lg font-bold">ألمّ فكّة إزاي؟</p>
            <div className="my-3">{earn?.content ?? <EarnCards />}</div>
            {s.fixtures ? (
              <>
                <p className="mb-2 rounded-xl bg-bg p-3 text-xs leading-5 text-ink-soft">للمعاينة بس: الزرار ده بيحاكي مكافأة ماتش جديد.</p>
                <Button block variant="secondary" size="md" onClick={() => s.earn(5)}>جرّب أكسب ٥ فكّة</Button>
              </>
            ) : (
              <Button block variant="secondary" size="md" onClick={() => { s.keepSelection(); if (earn?.backToRoom) earn.backToRoom(); else navigate('/') }}>{earn?.backToRoom ? 'ارجع للأوضة' : 'العب ماتش'}</Button>
            )}
          </section>
        ) : s.notice && s.notice.id === item.id ? (
          <section role="status" className="flex flex-col items-center gap-3 py-2 text-center">
            {s.notice.kind === 'bought' && owned ? (
              <Prize key={item.id} paid={price > 0} rays={!frame}>
                {show ? <ShowThumb sku={show.sku} size={150} /> : isReaction ? sticker('block my-2 [&_svg]:size-40')
                  : isTitle ? <TitleTag title={{ sku: item.id, name: item.name }} className="my-6 text-3xl" />
                  : <Unlock id={item.id} />}
              </Prize>
            ) : show ? <ShowThumb sku={show.sku} size={150} /> : isReaction ? sticker('my-2 [&_svg]:size-40')
              : isTitle ? <TitleTag title={{ sku: item.id, name: item.name }} className="my-6 text-3xl" />
              : <div className="py-7"><FramedAvatar frameId={s.notice.kind === 'removed' ? null : item.id} size="2xl" /></div>}
            <p className="text-lg font-bold">
              {show ? (s.notice.kind === 'bought' ? (celebration ? 'الاحتفال بقى بتاعك!' : 'الدخلة بقت بتاعتك!') : s.notice.kind === 'removed' ? (celebration ? 'وقّفت الاحتفال' : 'وقّفت الدخلة') : show.active) : s.notice.kind === 'bought' ? `${what} بقى بتاعك!` : s.notice.kind === 'equipped' ? (isTitle ? 'لبست اللقب' : 'لبست الإطار') : (isTitle ? 'شيلت اللقب' : 'شيلت الإطار')}
            </p>
            <p className="text-sm text-ink-soft">رصيدك دلوقتي <bdi dir="ltr">{digits(s.shop.balance)}</bdi> فكّة</p>
            {s.notice.kind === 'bought' && !equipped && !isReaction && (
              <Button block disabled={s.pending} onClick={wear}>{celebration ? 'شغّل الاحتفال' : entrance ? 'شغّل الدخلة' : 'البسه دلوقتي'}</Button>
            )}
            {isReaction && !equipped && <Button block onClick={useNow}>استخدمه دلوقتي</Button>}
            <Button block variant="secondary" size="md" onClick={close}>{isReaction && !equipped ? 'خليه في مقتنياتي' : 'تمام'}</Button>
          </section>
        ) : (
          <section className="flex flex-col items-center gap-3 pt-2 text-center">
            {entrance ? <EntrancePreview sku={entrance.sku} /> : celebration ? <CelebrationPreview sku={celebration.sku} /> : <div className={isReaction ? "pt-2" : isTitle ? "py-5" : "py-7"}><span data-sheet-art className="inline-flex">{isReaction ? sticker('[&_svg]:size-40') : isTitle ? <TitleTag title={{ sku: item.id, name: item.name }} className="text-3xl" /> : <FramedAvatar frameId={item.id} size="2xl" />}</span></div>}
            {isTitle && <RowPreview title={{ sku: item.id, name: item.name }} />}
            {frame && <RowPreview frame={frame.id} />}
            {stickerKind && <StickerSound key={stickerKind} kind={stickerKind} name={item.name} detail />}
            <p className="text-sm text-ink-soft">{show ? show.note.replace(/\.$/, '') : isReaction ? 'ستيكر تفاعل متحرّك، الكل بيشوفه' : isTitle ? 'بيظهر مع اسمك قدّام الكل' : 'بيظهر حوالين صورتك'} · الشراء مرة واحدة ودايم</p>
            <dl className="w-full divide-y divide-line rounded-2xl bg-bg px-4 text-sm">
              {!owned && <Row label="السعر" value={<><Coin size={18} /> <bdi dir="ltr">{digits(price)}</bdi></>} />}
              <Row label="رصيدك" value={<><Coin size={18} /> <bdi dir="ltr">{digits(s.shop.balance)}</bdi></>} />
              {!owned && price > 0 && missing === 0 && <Row label="هيفضل معاك" value={<bdi dir="ltr">{digits(after)}</bdi>} />}
            </dl>
            {s.error && <p role="alert" className="w-full rounded-xl bg-bg p-3 text-sm font-semibold text-error">{s.error}</p>}
            {owned && isReaction ? (
              equipped ? (
                <p role="status" className="w-full rounded-xl bg-bg p-3 text-sm font-bold text-success">لابسه دلوقتي</p>
              ) : (
                <Button block onClick={useNow}>استخدمه دلوقتي</Button>
              )
            ) : owned ? (
              equipped ? (
                <Button block variant="secondary" disabled={s.pending} onClick={takeOff}>{s.pending ? 'ثانية…' : celebration ? 'وقّف الاحتفال' : entrance ? 'وقّف الدخلة' : isTitle ? 'شيل اللقب' : 'شيل الإطار'}</Button>
              ) : (
                <Button block disabled={s.pending} onClick={wear}>{s.pending ? 'ثانية…' : celebration ? 'شغّل الاحتفال' : entrance ? 'شغّل الدخلة' : 'البسه'}</Button>
              )
            ) : missing > 0 ? (
              <>
                <p role="status" className="text-lg font-extrabold">فاضلك {digits(missing)} فكّة</p>
                <Button block onClick={() => s.setSheet('earn')}>ألمّ فكّة</Button>
              </>
            ) : (
              <Button block disabled={s.pending} onClick={() => s.buy(item.id)}>
                {s.pending ? 'ثانية…' : s.error ? 'جرّب تاني' : price === 0 ? 'خده ببلاش' : `اشتريه بـ ${digits(price)} فكّة`}
              </Button>
            )}
            <Button block variant="ghost" size="md" disabled={s.pending} onClick={close}>مش دلوقتي</Button>
          </section>
        )}
      </div>
    </dialog>
  )
}

function ShowThumb({ sku, size }: { sku: string; size: number }) {
  return getEntrance(sku) ? <EntranceThumb sku={sku} size={size} /> : <CelebrationThumb sku={sku} size={size} />
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="flex min-h-11 items-center justify-between"><dt>{label}</dt><dd className="flex items-center gap-1 font-bold">{value}</dd></div>
}
