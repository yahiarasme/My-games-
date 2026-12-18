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
      </header>
      <Podium players={snap.players} celebrate={celebrate} />
      <Leaderboard players={snap.players} meId={snap.me.player_id} onSelect={setViewing} />
      <AnimatePresence>
        {viewing && <PlayerProfileSheet key={viewing.id} roomId={snap.room.id} player={viewing} onClose={() => setViewing(null)} />}
      </AnimatePresence>
    </Screen>
  )
}
