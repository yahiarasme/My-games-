import { useEffect } from 'react'
import { AdButton } from './ads/AdButton'
import { useAds } from './ads/adStore'
import { EarnCards } from './ui/EarnCards'
import { FAKKA_ON } from './fakka'
import { refreshWallet, useWallet } from './useWallet'

/** Ways to earn, with today's progress from the server. */
export function EarnLive() {
  const w = useWallet(FAKKA_ON)
  const ads = useAds(FAKKA_ON)
  useEffect(() => { void refreshWallet(true) }, [])
  // The gift comes with the first counted match, so a complete history without it means it is still due.
  const welcome = !!w.limits && !w.loading && !w.failed && w.next === null && !w.entries.some(e => Number(e.components.welcome) > 0)
  return <EarnCards games={w.limits?.games.used} wins={w.limits?.wins.used} welcome={welcome} ad={<AdButton ads={ads} />} />
}
