import { StickerSound } from './StickerSound'
import type { ReactNode } from 'react'
import { Backpack } from 'lucide-react'
import { useRef, useState } from 'react'
import { useStickers } from '@/economy/stickerStore'
import { takeShopTab } from './stickerSheet'
import './stickers.css'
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
  return (
    <p className="flex min-h-11 items-center gap-1 rounded-full bg-ink px-3 text-sm font-bold text-white" role="status"
      aria-label={'رصيدك ' + digits(shop.balance) + ' فكّة'}>
      <Coin />
      <bdi dir="ltr">{digits(shop.balance)}</bdi>
    </p>
  )
}

export function statusOf(id: string, shop: { owned: readonly string[]; equipped: string | null; title?: string | null }) {
  if (shop.equipped === id || shop.title === id) return 'equipped' as const
  if (shop.owned.includes(id)) return 'owned' as const
  return 'buy' as const
}

function useItem(id: string) {
  const { shop, priceOf, nameOf } = useShop()
  const price = priceOf(id)
  const worn = useStickers().equipped.some(e => e.sku === id)
  const status = worn ? 'equipped' as const : statusOf(id, shop)
  const missing = missingFakka(shop.balance, price)
  const label = { equipped: 'لابسه دلوقتي', owned: 'ملكك', buy: missing ? 'فاضلك ' + digits(missing) + ' فكّة' : 'تقدر تشتريه' }[status]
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
        className={cn('flex min-h-44 w-full flex-col items-center gap-2 rounded-2xl bg-white p-3 pt-6 text-center ring-2',
          item.status === 'equipped' ? 'ring-ink' : 'ring-line')}>
        <FramedAvatar frameId={id} />
        <strong className="mt-2 text-sm">{item.name}</strong>
        {getFrame(id)?.kind === 'moving' && <span className="text-xs text-info">متحرّك</span>}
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
        className={cn('flex min-h-18 w-full items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 ring-2',
          item.status === 'equipped' ? 'ring-ink' : 'ring-line')}>
        <TitleTag title={{ sku: id, name: item.name }} className="text-xl" />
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
    <li className="flex flex-col items-center rounded-2xl bg-white pb-2 ring-2 ring-line">
      <button onClick={() => open(id)} aria-label={item.aria}
        className="flex w-full flex-1 flex-col items-center gap-2 rounded-2xl p-3">
        <span className="[&_svg]:size-24">{reaction && <CollectionSticker kind={reaction.kind} />}</span>
        <strong className="text-sm">{item.name}</strong>
        <Cost item={item} />
      </button>
      {reaction && <StickerSound kind={reaction.kind} name={item.name} detail />}
    </li>
  )
}

type Tab = 'frame' | 'title' | 'reaction'
const TABS: { id: Tab; label: string }[] = [{ id: 'frame', label: 'إطارات' }, { id: 'title', label: 'ألقاب' }, { id: 'reaction', label: 'الاستيكرات' }]
const TAB_NOTE: Record<Tab, string> = {
  frame: 'إطارات لصورتك. بتشتريها مرة وتفضل ملكك، ومبتأثّرش على اللعب أو النتيجة.',
  title: 'بيظهر تحت اسمك قدّام الكل، وبيفضل ملكك.',
  reaction: 'ستيكرات متحرّكة بتبعتها على إجابات صحابك، والكل بيشوفها. بتشتريها مرة وتفضل ملكك.',
}

/** `tools` sits beside the balance: how to earn and the history, when there is a real wallet behind the screen. */
export function Shop({ tools }: { tools?: ReactNode }) {
  const { setView, items, status, reload } = useShop()
  const [tab, setTab] = useState<Tab>(() => takeShopTab() ?? 'frame')
  // Swipe sideways to move between the tabs. The tabs read right to left, so the next one sits on the left
  // and dragging the page to the right brings it in, the way pages turn in an Arabic app.
  const [cameFrom, setCameFrom] = useState<'left' | 'right'>('left')
  const touch = useRef<{ x: number; y: number } | null>(null)
  const swipe = (dx: number, dy: number) => {
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    const next = TABS[TABS.findIndex(t => t.id === tab) + (dx > 0 ? 1 : -1)]
    if (next) { setCameFrom(dx > 0 ? 'left' : 'right'); setTab(next.id) }
  }
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 pt-1 max-[374px]:gap-1">
        <h1 className="me-auto flex items-center gap-1 text-2xl font-extrabold max-[374px]:text-lg!"><KioskIcon className="max-[374px]:size-7" />الكشك</h1>
        {tools}
        <BalanceChip />
      </header>
      <div role="tablist" aria-label="أقسام الكشك" className="grid grid-cols-3 gap-1 rounded-full bg-white p-1 ring-1 ring-line">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { setCameFrom(TABS.indexOf(t) > TABS.findIndex(x => x.id === tab) ? 'left' : 'right'); setTab(t.id) }}
            className={cn('min-h-11 rounded-full text-sm font-bold', tab === t.id ? 'bg-ink text-white' : 'text-ink-soft')}>{t.label}</button>
        ))}
      </div>
      <div key={tab} data-from={cameFrom} className="shop-swipe-in flex min-h-[60dvh] touch-pan-y flex-col gap-4"
        onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY } }}
        onTouchEnd={e => {
          const from = touch.current
          touch.current = null
          if (from) swipe(e.changedTouches[0].clientX - from.x, e.changedTouches[0].clientY - from.y)
        }}>
        <p className="text-sm leading-6 text-ink-soft">
          {TAB_NOTE[tab]}
        </p>
        {status === 'loading' && <p role="status" className="py-8 text-center text-sm text-ink-soft">ثانية…</p>}
        {status === 'disabled' && <p role="status" className="rounded-2xl bg-white p-5 text-center font-bold">الكشك لسه مفتحش. قريب!</p>}
        {status === 'error' && (
          <div role="alert" className="space-y-3 rounded-2xl bg-white p-5 text-center">
            <p className="font-bold">الكشك محمّلش.</p>
            <Button variant="secondary" size="md" onClick={reload}>جرّب تاني</Button>
          </div>
        )}
        {status === 'ready' && tab === 'frame' && <ul className="grid grid-cols-2 gap-3">{items.filter(id => getFrame(id)).map(id => <Tile key={id} id={id} />)}</ul>}
        {status === 'ready' && tab === 'title' && <ul className="flex flex-col gap-2">{items.filter(isTitleId).map(id => <TitleRow key={id} id={id} />)}</ul>}
        {status === 'ready' && tab === 'reaction' && <ul className="grid grid-cols-2 gap-3">{items.filter(isReactionId).map(id => <ReactionTile key={id} id={id} />)}</ul>}
      </div>
      <Button block variant="dark" size="md" onClick={() => setView('inventory')}>
        <Backpack size={20} />
        مقتنياتي
      </Button>
    </>
  )
}
