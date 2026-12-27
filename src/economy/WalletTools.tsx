import { useRef, useState } from 'react'
import { CircleHelp, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FAKKA_ON } from './fakka'
import { Wallet, type WalletSection } from './ui/Wallet'
import { loadOlder, useWallet } from './useWallet'

/** The two icons at the top of الكشك: how to earn Fakka, and the wallet history. */
export function WalletTools({ isGuest }: { isGuest: boolean }) {
  const w = useWallet(FAKKA_ON)
  const dialog = useRef<HTMLDialogElement>(null)
  const [section, setSection] = useState<WalletSection>('earn')
  if (w.balance === null) return null
  const show = (next: WalletSection) => {
    setSection(next)
    void w.refresh(true)
    dialog.current?.showModal()
  }
  return (
    <>
      <Button variant="secondary" size="icon" aria-label="ألمّ فكّة إزاي؟" onClick={() => show('earn')}><CircleHelp size={22} /></Button>
      <Button variant="secondary" size="icon" aria-label="سجل العمليات" onClick={() => show('history')}><History size={22} /></Button>
      <Wallet
        dialog={dialog}
        amount={w.balance}
        guest={isGuest}
        scenario=""
        section={section}
        live={{
          entries: w.entries, limits: w.limits, failed: w.failed, loading: w.loading,
          retry: () => void w.refresh(true),
          more: w.next != null ? () => void loadOlder() : null,
        }}
      />
    </>
  )
}
