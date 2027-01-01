import { api } from '@/lib/api'
import { useAction } from '@/hooks/useAction'
import { RoomSound } from '@/components/RoomSound'
import { RoomChat } from '@/components/RoomChat'
import { Loader2 } from 'lucide-react'
import { ConnectionBanner } from '@/components/ConnectionBanner'
import { HostChangeNotice } from '@/components/HostChangeNotice'
import { HostBar, useBotDriver } from '@/components/HostSettings'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useRoom } from '@/hooks/useRoom'
import { errorMessage } from '@/lib/errors'
import { navigate, useRoute } from '@/lib/router'
import { Final } from './Final'
import { JoinRoom } from './JoinRoom'
import { Lobby } from './Lobby'
import { Question } from './Question'
import { Reveal } from './Reveal'
import { Wager } from './Wager'

function Rejoin({ code, refresh }: { code: string; refresh: () => Promise<void> }) {
  const { busy, error, run } = useAction(refresh)
  return (
    <>
      <Button disabled={busy} onClick={() => run(() => api.joinRoom(code))}>
        {busy ? 'لحظة…' : 'ارجع للأوضة'}
      </Button>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
    </>
  )
}

export function RoomPage({ code }: { code: string }) {
  const { snapshot, fatal, connection, onlinePlayers, refresh, chatVersion, realtime, priorityAt } = useRoom(code)
  const route = useRoute()
  useBotDriver(snapshot, refresh)

  if (fatal?.code === 'not_a_member') return <JoinRoom code={code} onJoined={() => void refresh()} />

  if (fatal) {
    return (
      <Screen>
        <Card className="mt-16 flex flex-col items-center gap-4 text-center">
          <span className="text-5xl" aria-hidden>
            🧭
          </span>
          <p className="text-lg font-semibold">{errorMessage(fatal)}</p>
          {fatal.code === 'removed_from_room' && <Rejoin code={code} refresh={refresh} />}
          <Button variant="secondary" onClick={() => navigate('/')}>
            نرجع للرئيسية
          </Button>
        </Card>
      </Screen>
    )
  }

  if (!snapshot) {
    return (
      <>
        <ConnectionBanner connection={connection} />
        <div className="grid min-h-dvh place-items-center" role="status">
          <Loader2 className="size-8 animate-spin text-ink-soft motion-reduce:animate-none" aria-label="بنحمّل" />
        </div>
      </>
    )
  }

  const { room, round } = snapshot
  let body
  if (room.phase === 'LOBBY') body = <Lobby snap={snapshot} online={onlinePlayers} refresh={refresh} />
  else if (room.phase === 'ANSWERING' && round) body = <Question snap={snapshot} round={round} refresh={refresh} />
  else if (room.phase === 'REVEAL' && round) body = <Reveal snap={snapshot} round={round} refresh={refresh} />
  else if (room.phase === 'WAGER' && snapshot.wager) body = <Wager snap={snapshot} wager={snapshot.wager} refresh={refresh} />
  else if (room.phase === 'FINISHED') body = <Final snap={snapshot} refresh={refresh} />
  else body = (
    <Screen>
      <Card className="mt-16 flex flex-col items-center gap-4 text-center">
        <h1 className="text-xl font-bold">الأوضة دي اتقفلت</h1>
        <p className="text-ink-soft">كبير القعدة قفلها، أو اتقفلت لوحدها لأن ربع ساعة عدّى من غير ما حد يلعب أو يكتب فيها.</p>
        <Button className="w-full" onClick={() => navigate('/')}>ارجع للرئيسية</Button>
      </Card>
    </Screen>
  )

  return (
    <>
      <ConnectionBanner connection={connection} />
      {room.phase !== 'EXPIRED' && <HostBar snap={snapshot} refresh={refresh} />}
      <HostChangeNotice key={room.host_transferred_at ?? 'none'} snap={snapshot} />
      <RoomSound key={snapshot.me.role} snap={snapshot} online={connection === 'connected'}>
        {body}
      </RoomSound>
      {!(route.name === 'room' && route.settings) && <RoomChat key={room.id} snap={snapshot} live={{ chatVersion, realtime, priorityAt }} />}
    </>
  )
}
