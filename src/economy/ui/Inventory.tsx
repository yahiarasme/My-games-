import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getFrame } from '@/economy/frames'
import { cn } from '@/lib/cn'
import { KioskIcon } from './KioskIcon'
import { BalanceChip } from './Shop'
import { FramedAvatar } from './FrameTile'
import { useShop } from './shopStore'

export function Inventory() {
  const s = useShop()
  const { equipped, owned } = s.shop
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
        {owned.map(id => (
          <Row key={id} id={id} name={getFrame(id)!.name} note="ملكك" active={equipped === id} pending={s.pending}
            action={equipped === id ? { label: 'شيل الإطار', run: () => s.removeFrame() }
              : { label: equipped ? 'غيّر لده' : 'البسه', run: () => s.equipFrame(id) }} />
        ))}
      </ul>
      {owned.length === 0 && (
        <div className="rounded-2xl bg-white p-5 text-center">
          <p className="font-bold">لسه معاكش إطارات</p>
          <p className="mt-1 mb-3 text-sm text-ink-soft">اشتري أول إطار من الكشك وهيظهر هنا.</p>
          <Button variant="secondary" size="md" onClick={() => s.setView('shop')}>روح للكشك</Button>
        </div>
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
