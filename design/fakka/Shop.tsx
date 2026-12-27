import { Backpack } from 'lucide-react'
import { FRAMES, type FrameItem } from '@/economy/frames'
import { missingFakka } from '@/economy/shopState'
import { cn } from '@/lib/cn'
import { Coin } from './Balance'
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
  const { shop, open } = useShop()
  const status = statusOf(item, shop)
  const missing = missingFakka(shop.balance, item.price)
  const label = { equipped: 'لابسه دلوقتي', owned: 'ملكك', buy: missing ? 'فاضلك ' + digits(missing) + ' فكّة' : 'تقدر تشتريه' }[status]
  return (
    <li>
      <button
        onClick={() => open(item.id)}
        aria-label={`${item.name}، ${status === 'buy' ? digits(item.price) + ' فكّة' : ''} ${label}`}
        className={cn('flex min-h-44 w-full flex-col items-center gap-2 rounded-2xl bg-white p-3 pt-6 text-center ring-2',
          status === 'equipped' ? 'ring-ink' : 'ring-line')}
      >
        <FramedAvatar frameId={item.id} />
        <strong className="mt-2 text-sm">{item.name}</strong>
        {item.kind === 'moving' && <span className="text-xs text-info">متحرّك</span>}
        {status === 'buy' ? <Price price={item.price} /> : (
          <span className="rounded-full bg-[var(--success-surface)] px-2 py-0.5 text-xs font-bold text-success">{label}</span>
        )}
        {status === 'buy' && missing > 0 && <span className="text-xs text-ink-soft">{label}</span>}
      </button>
    </li>
  )
}

export function Shop() {
  const { setView } = useShop()
  return (
    <>
      <header className="flex items-center justify-between gap-2 pt-1">
        <h1 className="text-2xl font-extrabold">الكشك</h1>
        <BalanceChip />
      </header>
      <p className="text-sm leading-6 text-ink-soft">إطارات لصورتك. بتشتريها مرة وتفضل ملكك، ومبتأثّرش على اللعب أو النتيجة.</p>
      <ul className="grid grid-cols-2 gap-3">{FRAMES.map(f => <Tile key={f.id} item={f} />)}</ul>
      <Button block variant="dark" size="md" onClick={() => setView('inventory')}>
        <Backpack size={20} />
        مقتنياتي
      </Button>
    </>
  )
}
