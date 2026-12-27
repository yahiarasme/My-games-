import { useRef, useSyncExternalStore } from 'react'
import { GripVertical } from 'lucide-react'
import { ReactionSticker } from '@/components/ReactionSticker'
import type { ReactionKind } from '@/lib/types'
import type { StickerSlot } from '../stickers'

/**
 * Drag a sticker by its grip onto another one to swap them in the drawer:
 * a sticker from «باقي استيكراتك» dropped on a worn tile takes that slot, and a worn sticker dropped on a tile
 * from the rest takes the place of the one it lands on. Tiles opt in with `data-drop-slot` (worn) or `data-drop-kind` (rest).
 * Taps keep working: this only adds a second way to make the same replacement.
 */
interface Drag { kind: ReactionKind; slot: StickerSlot | null; x: number; y: number; target: string | null }
let drag: Drag | null = null
const listeners = new Set<() => void>()
const set = (d: Drag | null) => { drag = d; listeners.forEach(l => l()) }
const useDrag = () => useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => drag)

/** Which tile is the current drop target, for its highlight. */
export const useDropTarget = () => useDrag()?.target ?? null

function targetAt(x: number, y: number, from: { kind: ReactionKind; slot: StickerSlot | null }) {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-slot],[data-drop-kind]')
  if (!el) return null
  if (from.slot === null && el.dataset.dropSlot) return { id: 'slot:' + el.dataset.dropSlot, slot: Number(el.dataset.dropSlot) as StickerSlot, kind: from.kind }
  if (from.slot !== null && el.dataset.dropKind && el.dataset.dropKind !== from.kind) {
    return { id: 'kind:' + el.dataset.dropKind, slot: from.slot, kind: el.dataset.dropKind as ReactionKind }
  }
  return null
}

/** The small grip on a tile. Press, drag and release over a valid tile to replace. */
export function DragHandle({ kind, slot, label, disabled, onDrop }: {
  kind: ReactionKind; slot: StickerSlot | null; label: string; disabled?: boolean
  onDrop: (slot: StickerSlot, kind: ReactionKind) => void
}) {
  const active = useRef<number | null>(null)
  const at = useRef({ x: 0, y: 0 })
  const frame = useRef(0)
  const show = () => set({ kind, slot, x: at.current.x, y: at.current.y, target: targetAt(at.current.x, at.current.y, { kind, slot })?.id ?? null })
  // Near the top or bottom edge the page scrolls by itself, so both sections can be reached in one drag.
  const scroll = () => {
    frame.current = 0
    if (active.current === null) return
    const edge = 90
    const by = at.current.y < edge ? -14 : at.current.y > innerHeight - edge ? 14 : 0
    if (by) { window.scrollBy(0, by); show(); frame.current = requestAnimationFrame(scroll) }
  }
  const move = (e: React.PointerEvent) => {
    if (active.current !== e.pointerId) return
    at.current = { x: e.clientX, y: e.clientY }
    show()
    if (!frame.current) frame.current = requestAnimationFrame(scroll)
  }
  const end = (e: React.PointerEvent, drop: boolean) => {
    if (active.current !== e.pointerId) return
    active.current = null
    cancelAnimationFrame(frame.current)
    frame.current = 0
    const hit = drop ? targetAt(e.clientX, e.clientY, { kind, slot }) : null
    set(null)
    if (hit) onDrop(hit.slot, hit.kind)
  }
  return (
    <button type="button" aria-label={label} disabled={disabled}
      className="absolute end-0.5 top-0.5 grid size-9 cursor-grab touch-none place-items-center rounded-full text-ink-soft disabled:opacity-40"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        active.current = e.pointerId
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={e => end(e, true)}
      onPointerCancel={e => end(e, false)}
      onLostPointerCapture={e => end(e, false)}
      onContextMenu={e => e.preventDefault()}
    ><GripVertical size={18} aria-hidden /></button>
  )
}

/** The sticker that follows the finger. Lives once per screen. */
export function DragGhost() {
  const d = useDrag()
  if (!d) return null
  return (
    <span aria-hidden className="pointer-events-none fixed z-50 [&_svg]:size-20"
      style={{ left: d.x, top: d.y, transform: 'translate(-50%, -60%) scale(1.08)', filter: 'drop-shadow(0 6px 8px rgb(20 35 67 / 30%))' }}>
      <ReactionSticker kind={d.kind} />
    </span>
  )
}
