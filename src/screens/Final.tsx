import { SoundButton } from '@/components/RoomSound'
import { Leaderboard } from '@/components/Leaderboard'
import { Podium } from '@/components/Podium'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { useAction } from '@/hooks/useAction'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { api } from '@/lib/api'
import { navigate } from '@/lib/router'
import type { RoomSnapshot } from '@/lib/types'

export function Final({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const celebrate = useFirstSeen(`final:${snap.room.id}:${snap.room.session_number}`)
  const { busy, error, run } = useAction(refresh)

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
              العب مرة أخرى
            </Button>
          )}
          <Button block variant="secondary" onClick={() => navigate('/')}>
            الصفحة الرئيسية
          </Button>
        </div>
      }
    >
      <header className="relative px-11 pt-4 text-center">
        <div className="absolute end-0 top-4"><SoundButton /></div>
        <h1 className="text-3xl font-bold">انتهت اللعبة!</h1>
        <p className="text-ink-soft">مبروك للفائزين 🎉</p>
      </header>
      <Podium players={snap.players} celebrate={celebrate} />
      <Leaderboard players={snap.players} meId={snap.me.player_id} />
    </Screen>
  )
}
