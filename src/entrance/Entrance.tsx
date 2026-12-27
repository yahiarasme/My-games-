import { useCallback, useContext, useEffect, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'motion/react'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import { useRoomSoundEnabled } from '@/components/RoomSound'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { useShop } from '@/economy/ui/shopStore'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import type { PlayerView, RoomSnapshot } from '@/lib/types'
import { arrivals, opening } from './arrivals'
import { getEntrance } from './registry'
import type { EntranceProps } from './types'

/** Fetch the artwork, and the sound when it will be heard, before they are needed. */
function preload(sku: string, sound: boolean) {
  const entrance = getEntrance(sku)
  if (!entrance) return
  void entrance.load().catch(() => {})
  if (sound) new Audio(import.meta.env.BASE_URL + 'sounds/' + entrance.sound).preload = 'auto'
}

function useScene(sku: string) {
  const [Scene, setScene] = useState<ComponentType<EntranceProps> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    const entrance = getEntrance(sku)
    if (!entrance) return
    void entrance.load().then(
      (m) => {
        if (live) setScene(() => m.default)
      },
      () => {
        if (live) setFailed(true)
      },
    )
    return () => {
      live = false
    }
  }, [sku])
  return { Scene, failed: failed || !getEntrance(sku) }
}

function Arrival({ player, sku, event, done }: Entry & { done: () => void }) {
  const first = useFirstSeen(event)
  const enabled = useRoomSoundEnabled()
  const reduce = useReducedMotion()
  const { Scene, failed } = useScene(sku)
  const skip = !first || reduce || failed
  useEffect(() => {
    if (skip) {
      done()
      return
    }
    if (!Scene) {
      const timer = setTimeout(done, 2500)
      return () => clearTimeout(timer)
    }
  }, [Scene, skip, done])
  return skip || !Scene ? null : createPortal(<Scene player={player} sound={enabled} done={done} />, document.body)
}

type Entry = { event: string; player: PlayerView; sku: string }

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
    // The entrance worn on arrival is the one that plays, whatever is equipped while it waits its turn.
    const incoming = guests.map((player) => ({
      player,
      sku: player.entrance!,
      event: 'entrance:' + snap.room.id + ':' + player.id,
    }))
    if (host) incoming.push({ player: host, sku: host.lobby_entrance!, event: 'opening:' + snap.room.id + ':' + cue })
    setQueue((q) => {
      const active = q.filter((item) => snap.players.some((p) => p.id === item.player.id && p.lobby_entrance))
      return incoming.length || active.length !== q.length ? [...active, ...incoming] : q
    })
  }, [snap, enabled])

  const sound = useRoomSoundEnabled()
  const reduce = useReducedMotion()
  const worn = [...new Set(snap.players.flatMap((p) => p.lobby_entrance ?? []))].sort().join()
  useEffect(() => {
    if (enabled && !reduce && worn) worn.split(',').forEach((sku) => preload(sku, sound))
  }, [enabled, reduce, worn, sound])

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

export function EntranceThumb({ sku, size }: { sku: string; size?: number }) {
  const Thumb = getEntrance(sku)?.Thumb
  return Thumb ? <Thumb size={size} /> : null
}

/** Stays beside the avatar for as long as the entrance is equipped. */
export function EntranceBadge({ sku }: { sku: string | null | undefined }) {
  const entrance = getEntrance(sku)
  if (!entrance) return null
  return (
    <motion.span role="img" aria-label={entrance.badge} data-entrance={entrance.sku}
      className={cn('absolute -bottom-1.5 -start-2 z-10 grid size-6 place-items-center rounded-full ring-2 ring-surface motion-reduce:!transform-none', entrance.badgeClass)}
      animate={{ y: [0, -2, 0], rotate: [0, -8, 0] }}
      transition={{ duration: 0.55, repeat: Infinity, repeatDelay: 3 }}>
      <entrance.Badge />
    </motion.span>
  )
}

export function EntranceReplay({ player, sku, busy }: { player: PlayerView; sku: string; busy: boolean }) {
  const [playing, setPlaying] = useState(false)
  const { Scene, failed } = useScene(sku)
  const sound = useRoomSoundEnabled()
  useEffect(() => {
    if (busy) setPlaying(false)
  }, [busy])
  if (failed) return <p role="alert">تعذّر تحميل الدخلة. افتح البروفايل تاني.</p>
  return (
    <div className="flex shrink-0 flex-col gap-2">
      {playing && !busy && Scene && (
        <div className={cn('relative overflow-hidden rounded-2xl bg-bg', getEntrance(sku)!.previewBox)}>
          <Scene player={player} preview sound={sound} done={() => setPlaying(false)} />
        </div>
      )}
      <Button variant="secondary" size="sm" disabled={!Scene || busy} onClick={() => setPlaying((v) => !v)}>
        <EntranceThumb sku={sku} size={28} />
        {playing ? 'وقّف الدخلة' : 'شوف الدخلة'}
      </Button>
    </div>
  )
}

export function EntrancePreview({ sku }: { sku: string }) {
  const who = useContext(ShopAvatarContext)
  const { shop, nameOf } = useShop()
  const { Scene, failed } = useScene(sku)
  const [playing, setPlaying] = useState(false)
  return (
    <>
      <div className={cn('relative grid w-full place-items-center overflow-hidden rounded-2xl bg-bg', getEntrance(sku)?.previewBox)}>
        {playing && Scene ? (
          <Scene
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
            <EntranceThumb sku={sku} size={160} />
          </span>
        )}
      </div>
      {failed ? (
        <p role="alert">المعاينة متاحة لما تعيد تحميل الصفحة.</p>
      ) : (
        <Button size="sm" variant="secondary" disabled={!Scene} onClick={() => setPlaying((v) => !v)}>
          {playing ? 'وقّف المعاينة' : 'جرّب الدخلة بالصوت'}
        </Button>
      )}
    </>
  )
}
