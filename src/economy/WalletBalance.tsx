import { useRef } from 'react'
import { Balance } from './ui/Coin'
import { Wallet } from './ui/Wallet'
import { FAKKA_ON } from './fakka'
import { loadOlder, useWallet } from './useWallet'
import { navigate } from '@/lib/router'
import type { PlayerProfile } from '@/lib/identity'

/** Compact coin plus the wallet sheet. Renders nothing unless Fakka is switched on and the first read worked. */
export function WalletBalance({ isGuest }: { isGuest: boolean; profile?: PlayerProfile }) {
  const w = useWallet(FAKKA_ON)
  const dialog = useRef<HTMLDialogElement>(null)
  if (!FAKKA_ON || (w.balance === null && !w.failed)) return null
  if (w.balance === null) return null
  return (
    <>
      <Balance amount={w.balance} open={() => { void w.refresh(true); dialog.current?.showModal() }} />
      <Wallet
        dialog={dialog}
        amount={w.balance}
        guest={isGuest}
        scenario=""
        live={{
          entries: w.entries, limits: w.limits, failed: w.failed, loading: w.loading,
          retry: () => void w.refresh(true),
          more: w.next != null ? () => void loadOlder() : null,
          openShop: () => { dialog.current?.close(); navigate('/shop') },
        }}
      />
    </>
  )
}
