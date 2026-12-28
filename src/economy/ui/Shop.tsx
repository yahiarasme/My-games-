import { EntranceThumb } from '@/entrance/Entrance'
import { getEntrance, isEntranceId } from '@/entrance/registry'
import { CelebrationThumb } from '@/celebration/Celebration'
import { getCelebration, isCelebrationId } from '@/celebration/registry'
import { StickerSound } from './StickerSound'
import type { ReactNode } from 'react'
import { Backpack } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStickers } from '@/economy/stickerStore'
import { takeShopTab } from './stickerSheet'
import './sheetMotion.css'
import { useSwipeTabs } from './swipeTabs'
import { Shutter } from './Shutter'
import { useSpending } from './Prize'
import { getFrame } from '@/economy/frames'
import { getReaction, isReactionId } from '@/economy/reactions'
import { isTitleId } from '@/economy/titles'
import { missingFakka } from '@/economy/shopState'
import { cn } from '@/lib/cn'
import { Coin } from './Coin'
import { KioskIcon } from './KioskIcon'
import { digits } from './digits'
import { TitleTag } from '@/components/TitleTag'
import { CollectionSticker } from '@/components/stickers/CollectionSticker'
import { FramedAvatar, Price } from './FrameTile'
import { useShop } from './shopStore'
import { Button } from '@/components/ui/button'

export function BalanceChip() {
  const { shop } = useShop()
  const shown = useSpending(shop.balance)
  return (
    <p data-balance className="flex min-h-11 items-center gap-1 rounded-full bg-ink px-3 text-sm font-bold text-white" role="status"
      aria-label={'رصيدك ' + digits(shop.balance) + ' فكّة'}>
      <Coin />
      <bdi dir="ltr">{digits(shown)}</bdi>
    </p>
  )
}

export function statusOf(id: string, shop: { owned: readonly string[]; equipped: string | null; title?: string | null; entrance?: string | null; celebration?: string | null }) {
  if (shop.equipped === id || shop.title === id || shop.entrance === id || shop.celebration === id) return 'equipped' as const
  if (shop.owned.includes(id)) return 'owned' as const
  return 'buy' as const
}

function useItem(id: string) {
  const { shop, priceOf, nameOf } = useShop()
  const price = priceOf(id)
  const worn = useStickers().equipped.some(e => e.sku === id)
  const status = worn ? 'equipped' as const : statusOf(id, shop)
  const missing = missingFakka(shop.balance, price)
  const label = { equipped: (isEntranceId(id) || isCelebrationId(id) ? 'شغّالة' : 'لابسه دلوقتي'), owned: 'ملكك', buy: missing ? 'فاضلك ' + digits(missing) + ' فكّة' : 'تقدر تشتريه' }[status]
  const name = nameOf(id)
  return { name, price, status, missing, label, aria: `${name}، ${status === 'buy' ? digits(price) + ' فكّة' : ''} ${label}` }
}

function Cost({ item: { status, price, label, missing } }: { item: ReturnType<typeof useItem> }) {
  return (
    <>
      {status === 'buy' ? <Price price={price} /> : (
        <span className="rounded-full bg-[var(--success-surface)] px-2 py-0.5 text-xs font-bold text-success">{label}</span>
      )}
      {status === 'buy' && missing > 0 && <span className="text-xs text-ink-soft">{label}</span>}
    </>
  )
}

function Tile({ id }: { id: string }) {
  const { open } = useShop()
  const item = useItem(id)
  return (
    <li>
      <button onClick={() => open(id)} aria-label={item.aria}
        className={cn('press flex h-full min-h-40 w-full flex-col items-center gap-2 rounded-2xl bg-white p-3 pt-6 text-center ring-2',
          item.status === 'equipped' ? 'ring-ink' : 'ring-line')}>
        <span data-item-art={id} className="inline-flex"><FramedAvatar frameId={id} /></span>
        <strong className="mt-2 text-sm">{item.name}</strong>
        <Cost item={item} />
      </button>
    </li>
  )
}

/** A title is its own artwork: just the badge, then what it costs. */
function TitleRow({ id }: { id: string }) {
  const { open } = useShop()
  const item = useItem(id)
  return (
    <li>
      <button onClick={() => open(id)} aria-label={item.aria}
        className={cn('press flex min-h-18 w-full items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 ring-2',
          item.status === 'equipped' ? 'ring-ink' : 'ring-line')}>
        <span data-item-art={id} className="inline-flex"><TitleTag title={{ sku: id, name: item.name }} className="text-xl" /></span>
        <span className="flex shrink-0 flex-col items-end"><Cost item={item} /></span>
      </button>
    </li>
  )
}

/** A reaction sticker is its own artwork, shown at the size players meet it in the picker, and animated. */
function ReactionTile({ id }: { id: string }) {
  const { open } = useShop()
  const item = useItem(id)
  const reaction = getReaction(id)
  return (
    <li className="press flex flex-col items-center rounded-2xl bg-white pb-2 ring-2 ring-line">
      <button onClick={() => open(id)} aria-label={item.aria}
        className="press-area flex w-full flex-1 flex-col items-center gap-2 rounded-2xl p-3">
        <span data-item-art={id} className="[&_svg]:size-24">{reaction && <CollectionSticker kind={reaction.kind} />}</span>
        <strong className="text-sm">{item.name}</strong>
        <Cost item={item} />
      </button>
      {reaction && <StickerSound kind={reaction.kind} name={item.name} detail />}
    </li>
  )
}

function EntranceCard({ id }: { id: string }) {
  const { open } = useShop()
  const item = useItem(id)
  return (
    <li>
      <button type="button" aria-label={item.aria} onClick={() => open(id)}
        className={cn('press flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start ring-2', item.status === 'equipped' ? 'ring-ink' : 'ring-line')}>
        <span data-item-art={id} className="shrink-0"><EntranceThumb sku={id} size={104} /></span>
        <span className="flex min-w-0 flex-col items-start gap-1.5">
          <strong className="text-lg">{item.name}</strong>
          <span className="text-sm leading-6 text-ink-soft">{getEntrance(id)?.note}</span>
          <Cost item={item} />
        </span>
      </button>
    </li>
  )
}

function CelebrationCard({ id }: { id: string }) {
  const { open } = useShop()
  const item = useItem(id)
  return (
    <li>
      <button type="button" aria-label={item.aria} onClick={() => open(id)}
        className={cn('press flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-start ring-2', item.status === 'equipped' ? 'ring-ink' : 'ring-line')}>
        <span data-item-art={id} className="shrink-0"><CelebrationThumb sku={id} size={104} /></span>
        <span className="flex min-w-0 flex-col items-start gap-1.5">
          <strong className="text-lg">{item.name}</strong>
          <span className="text-sm leading-6 text-ink-soft">{getCelebration(id)?.note}</span>
          <Cost item={item} />
        </span>
      </button>
    </li>
  )
}

type Tab = 'frame' | 'title' | 'reaction' | 'entrance' | 'celebration'
const TABS: { id: Tab; label: string }[] = [{ id: 'frame', label: 'إطارات' }, { id: 'title', label: 'ألقاب' }, { id: 'reaction', label: 'الاستيكرات' }, { id: 'entrance', label: 'الدخلات' }, { id: 'celebration', label: 'الاحتفالات' }]
const TAB_NOTE: Record<Tab, string> = {
  celebration: 'لما تكسب، خلّي الشلة كلها تفتكرها.',
  entrance: 'اختار دخلة تظهر للشلة أول ما تدخل اللمّة.',
  frame: 'إطارات لصورتك. بتشتريها مرة وتفضل ملكك، ومبتأثّرش على اللعب أو النتيجة.',
  title: 'بيظهر مع اسمك قدّام الكل، وبيفضل ملكك.',
  reaction: 'ستيكرات متحرّكة بتبعتها على إجابات صحابك، والكل بيشوفها. بتشتريها مرة وتفضل ملكك.',
}

/** The shape of the shelf while the catalog loads. */
function Skeleton({ rows }: { rows: boolean }) {
  return (
    <div role="status">
      <span className="sr-only">ثانية…</span>
      <div aria-hidden="true" className={rows ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-3'}>
        {Array.from({ length: rows ? 5 : 4 }, (_, i) => (
          <div key={i} className={cn('flex items-center rounded-2xl bg-white/65', rows ? 'min-h-18 justify-between px-4' : 'min-h-44 flex-col justify-center gap-3')}>
            <i className={cn('rounded-full bg-line', rows ? 'h-7 w-28' : 'size-20')} />
            {!rows && <i className="h-3 w-20 rounded-full bg-line" />}
            <i className="h-3 w-11 rounded-full bg-line" />
          </div>
        ))}
      </div>
    </div>
  )
}

function Page({ tab, laying }: { tab: Tab; laying: boolean }) {
  const { items, status, reload } = useShop()
  const entrances = items.filter(id => getEntrance(id))
  const celebrations = items.filter(id => getCelebration(id))
  return (
    <>
      <p className="text-sm leading-6 text-ink-soft">
        {TAB_NOTE[tab]}
      </p>
      {status === 'loading' && <Skeleton rows={tab === 'title'} />}
      {status === 'disabled' && <p role="status" className="rounded-2xl bg-white p-5 text-center font-bold">الكشك لسه مفتحش. قريب!</p>}
      {status === 'error' && (
        <div role="alert" className="space-y-3 rounded-2xl bg-white p-5 text-center">
          <p className="font-bold">الكشك محمّلش.</p>
          <Button variant="secondary" size="md" onClick={reload}>جرّب تاني</Button>
        </div>
      )}
      {status === 'ready' && tab === 'entrance' && (entrances.length
        ? <ul className={cn('flex flex-col gap-3', laying && 'shelf-in')}>{entrances.map(id => <EntranceCard key={id} id={id} />)}</ul>
        : <p className="text-center text-sm">مفيش دخلات متاحة دلوقتي.</p>)}
      {status === 'ready' && tab === 'celebration' && (celebrations.length
        ? <ul className={cn('flex flex-col gap-3', laying && 'shelf-in')}>{celebrations.map(id => <CelebrationCard key={id} id={id} />)}</ul>
        : <p className="text-center text-sm">مفيش احتفالات متاحة دلوقتي.</p>)}
      {status === 'ready' && tab === 'frame' && <ul className={cn('grid grid-cols-2 gap-3', laying && 'shelf-in')}>{items.filter(id => getFrame(id)).map(id => <Tile key={id} id={id} />)}</ul>}
      {status === 'ready' && tab === 'title' && <ul className={cn('flex flex-col gap-2', laying && 'shelf-in')}>{items.filter(isTitleId).map(id => <TitleRow key={id} id={id} />)}</ul>}
      {status === 'ready' && tab === 'reaction' && <ul className={cn('grid grid-cols-2 gap-3', laying && 'shelf-in')}>{items.filter(isReactionId).map(id => <ReactionTile key={id} id={id} />)}</ul>}
    </>
  )
}

/** `tools` sits beside the balance: how to earn and the history, when there is a real wallet behind the screen. */
export function Shop({ tools, greet = false, onGreeted }: {
  tools?: ReactNode
  /** Lift the shutter: the player has just walked in. */
  greet?: boolean
  onGreeted?: () => void
}) {
  const { setView, status, selected } = useShop()
  // Pulling the page sideways moves it with the finger; the tab to the left is the next one.
  const [first] = useState(() => {
    const wanted = takeShopTab() ?? 'frame'
    return TABS.findIndex(t => t.id === wanted)
  })
  const { index, moving, go, track, pill, touch } = useSwipeTabs(TABS.length, first)
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  // An item reopened after a trip to earn Fakka comes first: no ceremony behind its sheet.
  const opening = greet && !reduced && selected === null
  const opened = () => onGreeted?.()
  // The goods are laid out once, when loading ends in front of the player. The shutter is an entrance of its own.
  const [laying, setLaying] = useState(status !== 'ready' && !opening)
  useEffect(() => {
    if (status !== 'ready' || !laying) return
    const t = setTimeout(() => setLaying(false), 700)
    return () => clearTimeout(t)
  }, [status, laying])
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 pt-1 max-[374px]:gap-1">
        <h1 className="me-auto flex items-center gap-1 text-2xl font-extrabold max-[374px]:text-lg!"><KioskIcon className={cn('max-[374px]:size-7', opening && 'kiosk-rise')} />الكشك</h1>
        {tools}
        <BalanceChip />
      </header>
      <div role="tablist" aria-label="أقسام الكشك" className="relative grid grid-cols-5 rounded-full bg-white p-1 ring-1 ring-line">
        <span aria-hidden="true" className="absolute inset-1"><span ref={pill} className="block h-full w-1/5 rounded-full bg-ink" /></span>
        {TABS.map((t, i) => (
          <button key={t.id} role="tab" aria-selected={index === i} onClick={() => go(i)}
            className={cn('relative min-h-11 rounded-full text-[11px] min-[390px]:text-sm font-bold transition-colors duration-200', index === i ? 'text-white' : 'text-ink-soft')}>{t.label}</button>
        ))}
      </div>
      <div className="relative -mx-4 -my-1 touch-pan-y overflow-clip py-1" {...touch}>
        {opening && <Shutter ready={status !== 'loading'} done={opened} />}
        <div ref={track} className="relative">
          {TABS.map((t, i) => (i === index || moving) && (
            <div key={t.id} inert={i !== index} style={i === index ? undefined : { transform: `translateX(${(index - i) * 100}%)` }}
              className={cn('flex min-h-[60dvh] flex-col gap-4 px-4', i !== index && 'absolute inset-x-0 top-0')}>
              <Page tab={t.id} laying={laying} />
            </div>
          ))}
        </div>
      </div>
      <Button block variant="dark" size="md" onClick={() => setView('inventory')}>
        <Backpack size={20} />
        مقتنياتي
      </Button>
    </>
  )
}
