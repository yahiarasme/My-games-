import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Podium } from '@/components/Podium'
import { useRoomHush, useRoomSoundEnabled } from '@/components/RoomSound'
import { Button } from '@/components/ui/button'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { useShop } from '@/economy/ui/shopStore'
import { takeFirstSeen } from '@/hooks/useFirstSeen'
import { podiumOf } from '@/lib/ranking'
import type { PlayerView, RoomSnapshot } from '@/lib/types'
import { dueCelebrations, takeNew } from './queue'
import { getCelebration } from './registry'
import { measure } from './stage'
import type { Scene } from './types'

const soundUrl = (file: string) => import.meta.env.BASE_URL + 'sounds/' + file

/** Fetch the artwork, and the sound when it will be heard, before they are needed. */
function preload(sku: string, sound: boolean) {
  const def = getCelebration(sku)
  if (!def) return
  void def.load().catch(() => {})
  if (sound) new Audio(soundUrl(def.sound)).preload = 'auto'
}

function useScene(sku: string) {
  const [scene, setScene] = useState<Scene | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    const def = getCelebration(sku)
    if (!def) return
    void def.load().then(
      (loaded) => { if (live) setScene(loaded) },
      () => { if (live) setFailed(true) },
    )
    return () => { live = false }
  }, [sku])
  return { scene, failed: failed || !getCelebration(sku) }
}

export function CelebrationThumb({ sku, size }: { sku: string; size?: number }) {
  const Thumb = getCelebration(sku)?.Thumb
  return Thumb ? <Thumb size={size} /> : null
}

/** The podium's own entrance settles first. */
const SETTLE_MS = 620
/** Between two tied winners. */
const NEXT_MS = 180
/** How late a slow download may still start a show. */
const LATE_MS = 4000
/** How long the single frame stays for a viewer who asked for less motion. */
const STILL_MS = 2600

/**
 * One winner's celebration, inside that winner's podium column. It borrows the real avatar, crown, name and step, moves
 * them with the drawn parts, and leaves everything as it found it. Nothing on the page waits for it.
 */
function Act({ sku, name, wait, sound, done }: { sku: string; name: string; wait: number; sound: boolean; done: () => void }) {
  const reduced = useReducedMotion()
  const { scene, failed } = useScene(sku)
  const hush = useRoomHush()
  const root = useRef<HTMLDivElement>(null)
  const def = getCelebration(sku)
  const [born] = useState(() => performance.now())
  // Muting in the middle of a show stops its sound, and never restarts the show.
  const audible = useRef(sound)
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    audible.current = sound
    if (!sound) audio.current?.pause()
  }, [sound])

  useEffect(() => {
    if (failed) {
      done()
      return
    }
    if (scene) return
    const timer = setTimeout(done, LATE_MS)
    return () => clearTimeout(timer)
  }, [scene, failed, done])

  useEffect(() => {
    const column = root.current?.closest<HTMLElement>('[data-podium]')
    if (!scene || !def || !column) return
    let frame = 0
    let end = 0
    let clear = () => {}
    const start = setTimeout(() => {
      const stage = measure(column)
      const draw = scene.animate(stage.spot)
      clear = stage.clear
      root.current!.style.visibility = 'visible'
      if (reduced) {
        draw(def.still)
        end = window.setTimeout(done, STILL_MS)
        return
      }
      if (audible.current) {
        hush?.()
        audio.current = new Audio(soundUrl(def.sound))
        // A browser that refuses sound before a tap still shows the celebration.
        void audio.current.play().catch(() => {})
      }
      const from = performance.now()
      const tick = () => {
        const t = performance.now() - from
        if (t >= def.duration) {
          done()
          return
        }
        draw(t / 1000)
        frame = requestAnimationFrame(tick)
      }
      tick()
    }, Math.max(0, wait - (performance.now() - born)))
    // Nobody is watching a hidden tab, and nobody should hear it either.
    const hide = () => { if (document.hidden) done() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearTimeout(start)
      clearTimeout(end)
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', hide)
      audio.current?.pause()
      audio.current = null
      clear()
    }
  }, [scene, def, reduced, hush, done, wait, born])

  return (
    <div ref={root} data-celebration={sku} className="pointer-events-none absolute bottom-28 left-1/2 h-0 w-0" style={{ visibility: 'hidden' }}>
      {scene && (
        <>
          <svg className="cel" aria-hidden><scene.Back /></svg>
          <svg className="cel z-20" aria-hidden><scene.Front /></svg>
        </>
      )}
      <p role="status" className="sr-only" style={{ visibility: 'visible' }}>{name} كسب اللمّة، {def?.name}</p>
    </div>
  )
}

interface Entry { event: string; player: string; name: string; sku: string; wait: number }

/**
 * The winners' celebrations, one after another, on the podium of a match that has just been settled. The server names
 * the winners and their order; this only plays what it was told, once per event.
 */
export function useVictoryCelebrations(snap: RoomSnapshot, enabled: boolean) {
  const taken = useRef(new Set<string>())
  const [queue, setQueue] = useState<Entry[]>([])
  const sound = useRoomSoundEnabled()
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!enabled) return
    // Taken even when nobody can watch: coming back later must not replay it.
    const fresh = takeNew(dueCelebrations(snap), taken.current, takeFirstSeen)
    if (!fresh.length || document.hidden) return
    for (const event of fresh) preload(event.sku, sound && !reduced)
    setQueue((q) => [
      ...q,
      ...fresh.flatMap((event, i) => {
        const player = snap.players.find((p) => p.id === event.player_id)
        return player ? [{ event: event.id, player: player.id, name: player.display_name, sku: event.sku, wait: q.length + i ? NEXT_MS : SETTLE_MS }] : []
      }),
    ])
  }, [snap, enabled, sound, reduced])

  // A fourth tied winner has no step to celebrate on, and someone may leave in the middle: both are passed over.
  const next = queue.find((entry) => podiumOf(snap.players).some((p) => p.id === entry.player))
  const event = next?.event
  const done = useCallback(() => setQueue((q) => q.filter((entry) => entry.event !== event)), [event])
  return next
    ? { player: next.player, node: <Act key={next.event} sku={next.sku} name={next.name} wait={next.wait} sound={sound} done={done} /> }
    : null
}

const RIVALS = [
  { id: 'rival-1', display_name: 'سمسم', avatar: 'donkey', score: 80 },
  { id: 'rival-2', display_name: 'بندق', avatar: 'fish', score: 55 },
]

/** The shop sheet's preview: the podium as the room will see it, with the current player on the first step. */
export function CelebrationPreview({ sku }: { sku: string }) {
  const who = useContext(ShopAvatarContext)
  const { shop, nameOf } = useShop()
  const { scene, failed } = useScene(sku)
  // Counts the plays; the podium stays on screen after the first one.
  const [run, setRun] = useState(0)
  const [playing, setPlaying] = useState(false)
  const done = useCallback(() => setPlaying(false), [])
  const title = shop.title ? nameOf(shop.title) : null
  const players = useMemo<PlayerView[]>(() => [
    {
      id: who.seed, avatar: who.avatar, display_name: who.name, role: 'player', score: 120,
      frame: shop.equipped, title: shop.title && title ? { sku: shop.title, name: title } : null,
    },
    ...RIVALS.map((rival) => ({ ...rival, role: 'player' as const })),
  ], [who, shop.equipped, shop.title, title])
  return (
    <>
      {run === 0 ? (
        <div data-sheet-art className="my-3"><CelebrationThumb sku={sku} size={176} /></div>
      ) : (
        <div className="w-full pt-4">
          <Podium key={run} players={players} celebrate
            act={playing ? { player: who.seed, node: <Act key={run} sku={sku} name={who.name} wait={SETTLE_MS} sound done={done} /> } : null} />
        </div>
      )}
      {failed ? (
        <p role="alert">المعاينة متاحة لما تعيد تحميل الصفحة.</p>
      ) : (
        <Button size="sm" variant="secondary" disabled={!scene || playing} className={run ? 'mt-3' : undefined}
          onClick={() => { setRun((n) => n + 1); setPlaying(true) }}>
          جرّب الاحتفال بالصوت
        </Button>
      )}
    </>
  )
}
