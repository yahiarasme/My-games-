import { FAKKA_ON } from './fakka'
import { Balance } from './ui/Coin'
import { useWallet } from './useWallet'
import { navigate } from '@/lib/router'

/** Compact coin that opens الكشك. Renders nothing unless Fakka is switched on and a balance is known. */
export function WalletBalance() {
  const { balance } = useWallet(FAKKA_ON)
  if (!FAKKA_ON || balance === null) return null
  return <Balance amount={balance} open={() => navigate('/shop')} />
}
