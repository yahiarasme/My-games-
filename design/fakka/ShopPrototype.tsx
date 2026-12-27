import { Standings } from './Standings'
import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Inventory } from '@/economy/ui/Inventory'
import { ItemSheet } from '@/economy/ui/ItemSheet'
import { Shop } from '@/economy/ui/Shop'
import { ShopProvider, useShop } from '@/economy/ui/shopStore'

const PRESETS = [0, 70, 75, 200, 500]

function Controls() {
  const s = useShop()
  return (
    <details className="rounded-2xl bg-white p-3 text-sm ring-1 ring-line">
      <summary className="min-h-11 cursor-pointer font-bold leading-[2.75rem]">لوحة المعاينة (مش جزء من اللعبة)</summary>
      <div className="flex flex-col gap-3 pb-2">
        <div className="flex flex-wrap gap-2" role="group" aria-label="رصيد تجريبي">
          {PRESETS.map(n => <Button key={n} size="sm" variant="secondary" onClick={() => s.setBalance(n)}>{n}</Button>)}
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={s.failNext} onChange={e => s.setFailNext(e.target.checked)} className="size-5" />
          الطلب الجاي يفشل
        </label>
        <Button size="sm" variant="dark" onClick={s.reset}><RotateCcw size={16} />ابدأ من الأول</Button>
      </div>
    </details>
  )
}

/** Shop + inventory prototype. Local fixtures only; ?page=shop&balance=70 */
export function ShopPrototype({ balance, start = 'shop' }: { balance: number; start?: 'shop' | 'inventory' }) {
  return (
    <ShopProvider balance={balance} start={start}>
      <Inner />
    </ShopProvider>
  )
}

function Inner() {
  const { view } = useShop()
  const [match, setMatch] = useState(false)
  return (
    <Screen brand="profile" className="gap-4 pb-8">
      <Button variant="dark" onClick={()=>setMatch(!match)}>{match ? 'ارجع للكشك' : 'جرّب في الماتش'}</Button>
      {match ? <Standings /> : view === 'shop' ? <Shop /> : <Inventory />}
      <Controls />
      <ItemSheet />
    </Screen>
  )
}
