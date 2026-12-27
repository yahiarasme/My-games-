import type { ReactNode } from 'react'
import { Backpack } from 'lucide-react'
import { useState } from 'react'
import { getFrame } from '@/economy/frames'
import { isTitleId } from '@/economy/titles'
import { missingFakka } from '@/economy/shopState'
import { cn } from '@/lib/cn'
import { Coin } from './Coin'
import { KioskIcon } from './KioskIcon'
import { digits } from './digits'
import { FramedAvatar, Price, TitledAvatar } from './FrameTile'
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

function Tile({ id }: { id: string }) {
  const { shop, open, priceOf, nameOf } = useShop()
  const price = priceOf(id)
  const name = nameOf(id)
  const title = isTitleId(id)
  const frame = getFrame(id)
  const status = statusOf(id, shop)
  const missing = missingFakka(shop.balance, price)
  const label = { equipped: 'لابسه دلوقتي', owned: 'ملكك', buy: missing ? 'فاضلك ' + digits(missing) + ' فكّة' : 'تقدر تشتريه' }[status]
  return (
    <li>
      <button
        onClick={() => open(id)}
        aria-label={`${name}، ${status === 'buy' ? digits(price) + ' فكّة' : ''} ${label}`}
        className={cn('flex min-h-44 w-full flex-col items-center gap-2 rounded-2xl bg-white p-3 ring-2',
          title ? 'justify-center' : 'pt-6', status === 'equipped' ? 'ring-ink' : 'ring-line')}
      >
        {title ? <TitledAvatar frameId={shop.equipped} title={name} size="md" /> : (
          <>
            <FramedAvatar frameId={id} />
            <strong className="mt-2 text-sm">{name}</strong>
            {frame?.kind === 'moving' && <span className="text-xs text-info">متحرّك</span>}
          </>
        )}
        {status === 'buy' ? <Price price={price} /> : (
          <span className="rounded-full bg-[var(--success-surface)] px-2 py-0.5 text-xs font-bold text-success">{label}</span>
        )}
        {status === 'buy' && missing > 0 && <span className="text-xs text-ink-soft">{label}</span>}
      </button>
    </li>
  )
}

type Tab = 'frame' | 'title'
const TABS: { id: Tab; label: string }[] = [{ id: 'frame', label: 'إطارات' }, { id: 'title', label: 'ألقاب' }]

/** `tools` sits beside the balance: how to earn and the history, when there is a real wallet behind the screen. */
export function Shop({ tools }: { tools?: ReactNode }) {
  const { setView, items, status, reload } = useShop()
  const [tab, setTab] = useState<Tab>('frame')
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 pt-1 max-[374px]:gap-1">
        <h1 className="me-auto flex items-center gap-1 text-2xl font-extrabold max-[374px]:text-lg!"><KioskIcon className="max-[374px]:size-7" />الكشك</h1>
        {tools}
        <BalanceChip />
      </header>
      <div role="tablist" aria-label="أقسام الكشك" className="grid grid-cols-2 gap-1 rounded-full bg-white p-1 ring-1 ring-line">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cn('min-h-11 rounded-full text-sm font-bold', tab === t.id ? 'bg-ink text-white' : 'text-ink-soft')}>{t.label}</button>
        ))}
      </div>
      <p className="text-sm leading-6 text-ink-soft">
        {tab === 'frame' ? 'إطارات لصورتك. بتشتريها مرة وتفضل ملكك، ومبتأثّرش على اللعب أو النتيجة.' : 'لقب يظهر تحت اسمك قدّام اللاعبين. مرة واحدة وبيفضل ملكك.'}
      </p>
      {status === 'loading' && <p role="status" className="py-8 text-center text-sm text-ink-soft">ثانية…</p>}
      {status === 'disabled' && <p role="status" className="rounded-2xl bg-white p-5 text-center font-bold">الكشك لسه مفتحش. قريب!</p>}
      {status === 'error' && (
        <div role="alert" className="space-y-3 rounded-2xl bg-white p-5 text-center">
          <p className="font-bold">الكشك محمّلش.</p>
          <Button variant="secondary" size="md" onClick={reload}>جرّب تاني</Button>
        </div>
      )}
      {status === 'ready' && <ul className="grid grid-cols-2 gap-3">{items.filter(id => isTitleId(id) === (tab === 'title') && (isTitleId(id) || getFrame(id))).map(id => <Tile key={id} id={id} />)}</ul>}
      <Button block variant="dark" size="md" onClick={() => setView('inventory')}>
        <Backpack size={20} />
        مقتنياتي
      </Button>
    </>
  )
}
