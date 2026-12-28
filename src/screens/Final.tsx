import { SoundButton } from '@/components/RoomSound'
import { AnimatePresence } from 'motion/react'
import { useEffect, useState } from 'react'
import { finalLine } from '@/lib/banter'
import { Leaderboard } from '@/components/Leaderboard'
import { PlayerProfileSheet } from '@/components/PlayerProfileSheet'
import { Podium } from '@/components/Podium'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { useAction } from '@/hooks/useAction'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { api } from '@/lib/api'
import { navigate } from '@/lib/router'
import type { PlayerView, RoomSnapshot } from '@/lib/types'
import { requestAd, useAds } from '@/economy/ads/adStore'
import { FAKKA_ON } from '@/economy/fakka'
import { useVictoryCelebrations } from '@/celebration/Celebration'
import { useMatchReward } from '@/economy/useMatchReward'
import { refreshWallet } from '@/economy/useWallet'
import { Reward } from '@/economy/ui/Reward'
import { Coin } from '@/economy/ui/Coin'
import { digits } from '@/economy/ui/digits'

export function Final({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const { id, session_number: session } = snap.room
  const key = `eshta:winner:${id}:`
  // Count only consecutive games actually seen in this tab. Refreshes reuse the same key.
  const previous: string[] = []
  try {
    for (const n of [session - 2, session - 1]) previous.push(sessionStorage.getItem(key + n) ?? '')
  } catch { /* Storage can be disabled. */ }
  const { winner, text } = finalLine(snap.players, id, session, previous)
  useEffect(() => {
    try {
      sessionStorage.setItem(key + session, winner)
      sessionStorage.removeItem(key + (session - 3))
    } catch { /* A missing streak never blocks the podium. */ }
  }, [key, session, winner])
  const celebrate = useFirstSeen(`final:${snap.room.id}:${snap.room.session_number}`)
  const { busy, error, run } = useAction(refresh)
  const [viewing, setViewing] = useState<PlayerView | null>(null)
  const reward = useMatchReward(snap.room.id, FAKKA_ON)
  // The winners' own shows come first; the podium and the reward line wait for the last one to let the results through.
  const { show, holding } = useVictoryCelebrations(snap, FAKKA_ON)
  const [rewardOpen, setRewardOpen] = useState(false)
  useEffect(() => { if (reward?.state === 'settled') void refreshWallet() }, [reward?.state])

  const ads = useAds(FAKKA_ON)
  const doubling = reward?.state === 'settled' && reward.receipt_id && reward.doubleable > 0 ? reward.receipt_id : null
  const doubled = !!doubling && ((reward?.state === 'settled' && reward.doubled) || ads.doubled.includes(doubling))
  const adState = doubled ? 'verified' as const
    : ads.receipt === doubling && ads.phase !== 'idle' && ads.phase !== 'credited'
      ? (ads.phase === 'loading' || ads.phase === 'ready' || ads.phase === 'playing' ? 'busy' as const : ads.phase)
      : ads.offer?.enabled && ads.offer.remaining === 0 ? 'quota' as const : 'offer' as const

  if (rewardOpen && reward?.state === 'settled')
    return <Reward scenario="" balance={(reward.balance_after ?? reward.total) - reward.total} receipt={reward.receipt_id ?? `${snap.room.id}:${reward.session}`}
      live={{ ...reward, ad: doubling && (doubled || ads.offer?.enabled)
        ? { amount: reward.doubleable, state: adState, watch: () => void requestAd('double', doubling) } : undefined }} done={() => setRewardOpen(false)} />

  return (
    <Screen brand="final"
      screenKey="final"
      footer={
        <div className="flex flex-col gap-2">
          {error && (
            <p role="alert" className="text-center text-sm text-error">
              {error}
            </p>
          )}
          {snap.me.is_host && (
            <Button block onClick={() => run(() => api.playAgain(snap.room.id))} disabled={busy}>
              واحدة كمان؟
            </Button>
          )}
          <Button block variant="secondary" onClick={() => navigate('/')}>
            نرجع للرئيسية
          </Button>
        </div>
      }
    >
      <header className="relative px-11 pt-4 text-center">
        <div className="absolute end-0 top-4"><SoundButton /></div>
        <h1 className="text-3xl font-bold">خلصت يا معلم!</h1>
        <p className="text-ink-soft">{text}</p>
        {FAKKA_ON && !holding && reward?.state === 'pending' && <p role="status" className="mt-2 text-sm text-ink-soft">بنحسب مكافأتك…</p>}
        {FAKKA_ON && !holding && reward?.state === 'settled' && reward.total > 0 && (
          <Button variant="dark" size="sm" className="mt-2" onClick={() => setRewardOpen(true)}>
            <Coin size={20} />لمّيت <bdi dir="ltr">{digits(reward.total)}</bdi> فكّة
          </Button>
        )}
      </header>
      <Podium players={snap.players} celebrate={celebrate} hold={holding} />
      <Leaderboard players={snap.players} meId={snap.me.player_id} onSelect={setViewing} />
      {show}
      <AnimatePresence>
        {viewing && <PlayerProfileSheet key={viewing.id} roomId={snap.room.id} player={viewing} onClose={() => setViewing(null)} />}
      </AnimatePresence>
    </Screen>
  )
}
