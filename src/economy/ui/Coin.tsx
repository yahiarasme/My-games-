import compactCoin from './coin/export/fakka-small.svg'
import fullCoin from './coin/export/fakka.svg'
import { digits } from './digits'

export function Coin({ size = 22 }: { size?: number }) {
  return (
    <img
      src={size <= 32 ? compactCoin : fullCoin}
      width={size}
      height={size}
      className="shrink-0"
      alt=""
      aria-hidden="true"
    />
  )
}

export function Balance({ amount, open, opens = 'الكشك' }: { amount: number; open: () => void; opens?: string }) {
  return (
    <button
      aria-label={'رصيدك ' + digits(amount) + ' فكّة، افتح ' + opens}
      onClick={open}
      className="flex min-h-11 w-24 shrink-0 items-center justify-center gap-1 rounded-full bg-ink text-sm font-bold text-white focus-visible:outline-offset-4"
    >
      <Coin />
      <bdi dir="ltr">{digits(amount)}</bdi>
    </button>
  )
}
