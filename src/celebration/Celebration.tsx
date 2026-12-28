import { useCallback, useContext, useEffect, useRef, useState, type ComponentType } from 'react'
import { createPortal } from 'react-dom'
import { useReducedMotion } from 'motion/react'
import { useRoomCue, useRoomSoundEnabled } from '@/components/RoomSound'
import { Button } from '@/components/ui/button'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { useShop } from '@/economy/ui/shopStore'
import { FullPreview } from '@/entrance/Entrance'
import { peekSeen, takeFirstSeen } from '@/hooks/useFirstSeen'
import type { PlayerView, RoomSnapshot } from '@/lib/types'
import { dueCelebrations, takeNew } from './queue'
import { getCelebration } from './registry'
import type { CelebrationProps } from './types'

/** Fetch the artwork, and the sound when it will be heard, before they are needed. */
export function preload(sku: string, sound: boolean) {
  const def = getCelebration(sku)
  if (!def) return
  void def.load().catch(() => {})
  if (sound) for (const file of def.sounds) new Audio(import.meta.env.BASE_URL + 'sounds/' + file).preload = 'auto'
}

function useScene(sku: string) {
  const [Scene, setScene] = useState<ComponentType<CelebrationProps> | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    const def = getCelebration(sku)
    if (!def) return
    void def.load().then(
      (m) => { if (live) setScene(() => m.default) },
      () => { if (live) setFailed(true) },
    )
    return () => { live = false }
  }, [sku])
  return { Scene, failed: failed || !getCelebration(sku) }
}

export function CelebrationThumb({ sku, size }: { sku: string; size?: number }) {
  const Thumb = getCelebration(sku)?.Thumb
  return Thumb ? <Thumb size={size} /> : null
}

interface Entry { event: string; player: PlayerView; sku: string }

/** How long a slow download may keep the results waiting. */
const LATE_MS = 4000

function Show({ entry, last, reveal, done: finished, skip }: {
  entry: Entry; last: boolean; reveal: () => void; done: () => void; skip: () => void
}) {
  const enabled = useRoomSoundEnabled()
  const reduced = useReducedMotion()
  const { Scene, failed } = useScene(entry.sku)
  // The runner, a hidden tab and the skip button can all end a show: only the first counts.
  const ended = useRef(false)
  const done = useCallback(() => {
    if (ended.current) return
    ended.current = true
    finished()
  }, [finished])
  useEffect(() => {
    if (failed) {
      done()
      return
    }
    if (!Scene) {
      const timer = setTimeout(done, LATE_MS)
      return () => clearTimeout(timer)
    }
  }, [Scene, failed, done])
  if (failed || !Scene) return null
  const def = getCelebration(entry.sku)!
  return createPortal(
    // The whole screen belongs to the show: a tap cannot reach the results behind it.
    <div data-celebration={entry.sku} className="fixed inset-0 z-40" dir="rtl">
      <Scene player={entry.player} sound={enabled && !reduced} done={done} reveal={last ? reveal : undefined} />
      <p role="status" className="sr-only">{entry.player.display_name} كسب اللمّة، {def.name}</p>
      <Button size="sm" variant="secondary" onClick={() => { ended.current = true; skip() }}
        className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),1rem)] z-50 mx-auto w-fit shadow-lg">
        تخطّي
      </Button>
    </div>,
    document.body,
  )
}

/**
 * The winners' celebrations, one after another, when a match has just been settled. The server names the winners and
 * their order; this only plays what it was told, once per event. `holding` is true until the last show starts to let
 * the results through, so that the podium arrives as the show leaves.
 */
export function useVictoryCelebrations(snap: RoomSnapshot, enabled: boolean) {
  const taken = useRef(new Set<string>())
  const [queue, setQueue] = useState<Entry[]>([])
  const [revealed, setRevealed] = useState(false)
  const cue = useRoomCue()
  const sound = useRoomSoundEnabled()
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!enabled) return
    const due = dueCelebrations(snap)
    // Taken even when nobody can watch: coming back later must not replay it.
    const fresh = takeNew(due, taken.current, takeFirstSeen)
    if (!fresh.length || document.hidden) return
    for (const event of fresh) preload(event.sku, sound && !reduced)
    setRevealed(false)
    setQueue((q) => [
      ...q,
      ...fresh.flatMap((event) => {
        const player = snap.players.find((p) => p.id === event.player_id)
        return player ? [{ event: event.id, player, sku: event.sku }] : []
      }),
    ])
  }, [snap, enabled, sound, reduced])

  const next = queue[0]
  const advance = useCallback(() => setQueue((q) => (q[0] === next ? q.slice(1) : q)), [next])
  // After the last show, or a skip, the room's own fanfare that was held back while the show played.
  const finish = useCallback(() => {
    setQueue([])
    setRevealed(true)
    cue('winner')
  }, [cue])
  const release = useCallback(() => setRevealed(true), [])
  const done = useCallback(() => {
    if (queue.length <= 1) finish()
    else advance()
  }, [queue.length, advance, finish])

  // From the very first render of a fresh result: the podium must never flash before the show that comes first.
  const waiting = enabled && !document.hidden && dueCelebrations(snap).some((e) => !taken.current.has(e.id) && !peekSeen(e.id))
  return {
    holding: waiting || (queue.length > 0 && !revealed),
    show: next && <Show key={next.event} entry={next} last={queue.length === 1} reveal={release} done={done} skip={finish} />,
  }
}

/** The shop sheet's preview: the whole show with the current player's own identity, and nothing else happens. */
export function CelebrationPreview({ sku }: { sku: string }) {
  const who = useContext(ShopAvatarContext)
  const { shop, nameOf } = useShop()
  const { Scene, failed } = useScene(sku)
  const [playing, setPlaying] = useState(false)
  const art = useRef<HTMLDivElement>(null)
  const stop = useCallback(() => setPlaying(false), [])
  const reduced = useReducedMotion()
  return (
    <>
      <div ref={art} data-sheet-art className="my-3">
        <CelebrationThumb sku={sku} size={176} />
      </div>
      {playing && Scene && (
        <FullPreview Scene={Scene} sound={!reduced} landing={art} stop="وقّف المعاينة" done={stop} label="معاينة الاحتفال"
          player={{
            id: who.seed,
            avatar: who.avatar,
            display_name: who.name,
            frame: shop.equipped,
            title: shop.title ? { sku: shop.title, name: nameOf(shop.title) } : null,
          }}
        />
      )}
      {failed ? (
        <p role="alert">المعاينة متاحة لما تعيد تحميل الصفحة.</p>
      ) : (
        <Button size="sm" variant="secondary" disabled={!Scene} onClick={() => setPlaying(true)}>
          جرّب الاحتفال بالصوت
        </Button>
      )}
    </>
  )
}
