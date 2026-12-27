import type { ReactNode } from 'react'
import { Backpack } from 'lucide-react'
import { getFrame, type FrameItem } from '@/economy/frames'
import { missingFakka } from '@/economy/shopState'
import { cn } from '@/lib/cn'
import { Coin } from './Coin'
import { KioskIcon } from './KioskIcon'
import { digits } from './digits'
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

export function statusOf(item: FrameItem, shop: { owned: readonly string[]; equipped: string | null }) {
  if (shop.equipped === item.id) return 'equipped' as const
  if (shop.owned.includes(item.id)) return 'owned' as const
  return 'buy' as const
}

function Tile({ item }: { item: FrameItem }) {
  const { shop, open, priceOf } = useShop()
  const price = priceOf(item.id)
  const status = statusOf(item, shop)
  const missing = missingFakka(shop.balance, price)
  const label = { equipped: 'لابسه دلوقتي', owned: 'ملكك', buy: missing ? 'فاضلك ' + digits(missing) + ' فكّة' : 'تقدر تشتريه' }[status]
  return (
    <li>
      <button
        onClick={() => open(item.id)}
        aria-label={`${item.name}، ${status === 'buy' ? digits(price) + ' فكّة' : ''} ${label}`}
        className={cn('flex min-h-44 w-full flex-col items-center gap-2 rounded-2xl bg-white p-3 pt-6 text-center ring-2',
          status === 'equipped' ? 'ring-ink' : 'ring-line')}
      >
        <FramedAvatar frameId={item.id} />
        <strong className="mt-2 text-sm">{item.name}</strong>
        {item.kind === 'moving' && <span className="text-xs text-info">متحرّك</span>}
        {status === 'buy' ? <Price price={price} /> : (
          <span className="rounded-full bg-[var(--success-surface)] px-2 py-0.5 text-xs font-bold text-success">{label}</span>
        )}
        {status === 'buy' && missing > 0 && <span className="text-xs text-ink-soft">{label}</span>}
      </button>
    </li>
  )
}

/** `tools` sits beside the balance: how to earn and the history, when there is a real wallet behind the screen. */
export function Shop({ tools }: { tools?: ReactNode }) {
  const { setView, items, status, reload } = useShop()
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 pt-1 max-[374px]:gap-1">
        <h1 className="me-auto flex items-center gap-1 text-2xl font-extrabold max-[374px]:text-lg!"><KioskIcon className="max-[374px]:size-7" />الكشك</h1>
        {tools}
        <BalanceChip />
      </header>
      <p className="text-sm leading-6 text-ink-soft">إطارات لصورتك. بتشتريها مرة وتفضل ملكك، ومبتأثّرش على اللعب أو النتيجة.</p>
      {status === 'loading' && <p role="status" className="py-8 text-center text-sm text-ink-soft">ثانية…</p>}
      {status === 'disabled' && <p role="status" className="rounded-2xl bg-white p-5 text-center font-bold">الكشك لسه مفتحش. قريب!</p>}
      {status === 'error' && (
        <div role="alert" className="space-y-3 rounded-2xl bg-white p-5 text-center">
          <p className="font-bold">الكشك محمّلش.</p>
          <Button variant="secondary" size="md" onClick={reload}>جرّب تاني</Button>
        </div>
      )}
      {status === 'ready' && <ul className="grid grid-cols-2 gap-3">{items.map(id => getFrame(id)).filter((f): f is FrameItem => !!f).map(f => <Tile key={f.id} item={f} />)}</ul>}
      <Button block variant="dark" size="md" onClick={() => setView('inventory')}>
        <Backpack size={20} />
        مقتنياتي
      </Button>
    </>
  )
}
