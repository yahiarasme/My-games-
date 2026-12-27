import { useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'motion/react'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { useRoomSoundEnabled } from '@/components/RoomSound'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { useShop } from '@/economy/ui/shopStore'
import { Button } from '@/components/ui/button'
import { avatarUrl } from '@/lib/identity'
import type { PlayerView, RoomSnapshot } from '@/lib/types'
import { arrivals } from './arrivals'

type Ride = typeof import('./Ride').default
function useRide() {
  const [ride, setRide] = useState<Ride | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    void import('./Ride').then(
      (m) => {
        if (live) setRide(() => m.default)
      },
      () => {
        if (live) setFailed(true)
      },
    )
    return () => {
      live = false
    }
  }, [])
  return { Ride: ride, failed }
}

function Arrival({ player, room, done }: { player: PlayerView; room: string; done: () => void }) {
  const first = useFirstSeen('entrance:' + room + ':' + player.id)
  const enabled = useRoomSoundEnabled()
  const reduce = useReducedMotion()
  const { Ride, failed } = useRide()
  const skip = !first || reduce || failed
  useEffect(() => {
    if (skip) {
      done()
      return
    }
    if (!Ride) {
      const timer = setTimeout(done, 2500)
      return () => clearTimeout(timer)
    }
  }, [Ride, skip, done])
  return skip || !Ride ? null : createPortal(<Ride player={player} sound={enabled} done={done} />, document.body)
}

export function LobbyEntrance({ snap }: { snap: RoomSnapshot }) {
  const previous = useRef<Set<string> | undefined>(undefined)
  const [queue, setQueue] = useState<PlayerView[]>([])
  useEffect(() => {
    const incoming = arrivals(snap, previous.current)
    previous.current = new Set(snap.players.map((p) => p.id))
    if (incoming.length && !document.hidden) setQueue((q) => [...q, ...incoming])
  }, [snap])
  useEffect(() => {
    const clear = () => {
      if (document.hidden) setQueue([])
    }
    document.addEventListener('visibilitychange', clear)
    return () => document.removeEventListener('visibilitychange', clear)
  }, [])
  const [done] = useState(() => () => setQueue((q) => q.slice(1)))
  const next = queue[0]
  useEffect(() => {
    if (next && !snap.players.some((p) => p.id === next.id)) done()
  }, [next, snap.players, done])
  return next ? <Arrival key={next.id} player={next} room={snap.room.id} done={done} /> : null
}

export function TukArt({ size = 88 }: { size?: number }) {
  return <img alt="" width={size} height={size} src={avatarUrl('tuktuk')!} />
}

export function EntrancePreview() {
  const who = useContext(ShopAvatarContext)
  const { shop, nameOf } = useShop()
  const { Ride, failed } = useRide()
  const [playing, setPlaying] = useState(false)
  return (
    <>
      <div className="relative grid h-56 w-full place-items-center overflow-hidden rounded-2xl bg-bg">
        {playing && Ride ? (
          <Ride
            preview
            player={{
              id: who.seed,
              avatar: who.avatar,
              display_name: who.name,
              frame: shop.equipped,
              title: shop.title ? { sku: shop.title, name: nameOf(shop.title) } : null,
            }}
            sound
            done={() => setPlaying(false)}
          />
        ) : (
          <span data-sheet-art>
            <TukArt size={160} />
          </span>
        )}
      </div>
      {failed ? (
        <p role="alert">المعاينة متاحة لما تعيد تحميل الصفحة.</p>
      ) : (
        <Button size="sm" variant="secondary" disabled={!Ride} onClick={() => setPlaying((v) => !v)}>
          {playing ? 'وقّف المعاينة' : 'جرّب الدخلة بالصوت'}
        </Button>
      )}
    </>
  )
}
