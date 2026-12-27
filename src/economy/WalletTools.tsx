import { useEffect, useRef, useState } from 'react'
import { CircleHelp, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getAds, refreshAds, useAds } from './ads/adStore'
import { EarnLive } from './EarnLive'
import { FAKKA_ON } from './fakka'
import { Wallet, type WalletSection } from './ui/Wallet'
import { loadOlder, useWallet } from './useWallet'

/** The two icons at the top of الكشك: how to earn Fakka, and the wallet history. */
export function WalletTools({ isGuest }: { isGuest: boolean }) {
  const w = useWallet(FAKKA_ON)
  const dialog = useRef<HTMLDialogElement>(null)
  const [section, setSection] = useState<WalletSection>('earn')
  const ads = useAds(FAKKA_ON)
  const [open, setOpen] = useState(false)
  const covered = ads.phase === 'playing'
  useEffect(() => {
    // A real ad closes every sheet to be visible. Bring this one back with the outcome.
    if (open && !covered && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [open, covered])
  if (w.balance === null) return null
  const show = (next: WalletSection) => {
    setSection(next)
    void w.refresh(true)
    void refreshAds()
    setOpen(true)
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
        // The browser reports a close late: by then the player may have opened the other section already.
        onClose={() => { if (!dialog.current?.open && getAds().phase !== 'playing') setOpen(false) }}
        live={{
          entries: w.entries, limits: w.limits, failed: w.failed, loading: w.loading,
          retry: () => void w.refresh(true),
          more: w.next != null ? () => void loadOlder() : null,
          earn: <EarnLive />,
        }}
      />
    </>
  )
}
