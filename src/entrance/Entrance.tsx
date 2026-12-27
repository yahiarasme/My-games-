import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'motion/react'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { useRoomSoundEnabled } from '@/components/RoomSound'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { useShop } from '@/economy/ui/shopStore'
import { Button } from '@/components/ui/button'
import { avatarUrl } from '@/lib/identity'
import type { PlayerView, RoomSnapshot } from '@/lib/types'
import { arrivals, opening, TUKTUK } from './arrivals'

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

function Arrival({ player, event, done }: { player: PlayerView; event: string; done: () => void }) {
  const first = useFirstSeen(event)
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

type Entry = { event: string; player: PlayerView }

export function useLobbyEntrance(snap: RoomSnapshot, enabled: boolean) {
  const previous = useRef<Set<string> | undefined>(undefined)
  const lastCue = useRef<string | null | undefined>(undefined)
  const [queue, setQueue] = useState<Entry[]>([])
  useEffect(() => {
    const cue = snap.room.host_intro_at
    const host = cue !== lastCue.current && opening(snap, previous.current)
    const guests = arrivals(snap, previous.current)
    previous.current = new Set(snap.players.map((p) => p.id))
    lastCue.current = cue
    if (!enabled || document.hidden) return
    const incoming = guests.map((player) => ({ player, event: 'entrance:' + snap.room.id + ':' + player.id }))
    if (host) incoming.push({ player: host, event: 'opening:' + snap.room.id + ':' + cue })
    setQueue((q) => {
      const active = q.filter((item) =>
        snap.players.some((p) => p.id === item.player.id && p.lobby_entrance === TUKTUK),
      )
      return incoming.length || active.length !== q.length ? [...active, ...incoming] : q
    })
  }, [snap, enabled])
  useEffect(() => {
    const clear = () => {
      if (document.hidden) setQueue([])
    }
    document.addEventListener('visibilitychange', clear)
    return () => document.removeEventListener('visibilitychange', clear)
  }, [])
  const next = queue[0]
  const done = useCallback(() => setQueue((q) => (q[0] === next ? q.slice(1) : q)), [next])
  return { count: queue.length, animation: next && <Arrival key={next.event} {...next} done={done} /> }
}

export function EntranceReplay({ player, busy }: { player: PlayerView; busy: boolean }) {
  const [playing, setPlaying] = useState(false)
  const { Ride, failed } = useRide()
  const sound = useRoomSoundEnabled()
  useEffect(() => {
    if (busy) setPlaying(false)
  }, [busy])
  if (failed) return <p role="alert">تعذّر تحميل الدخلة. افتح البروفايل تاني.</p>
  return (
    <div className="flex shrink-0 flex-col gap-2">
      {playing && !busy && Ride && (
        <div className="relative h-64 overflow-hidden rounded-2xl bg-bg">
          <Ride player={player} preview sound={sound} done={() => setPlaying(false)} />
        </div>
      )}
      <Button variant="secondary" size="sm" disabled={!Ride || busy} onClick={() => setPlaying((v) => !v)}>
        <TukArt size={28} />
        {playing ? 'وقّف الدخلة' : 'شوف الدخلة'}
      </Button>
    </div>
  )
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
