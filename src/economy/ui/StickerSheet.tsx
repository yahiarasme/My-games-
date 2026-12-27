import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { ReactionSticker, reactionLabels } from '@/components/ReactionSticker'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import type { ReactionKind } from '@/lib/types'
import { replaceSticker, useStickers } from '../stickerStore'
import type { StickerSlot } from '../stickers'
import { closeStickerSheet, useStickerTarget } from './stickerSheet'
import './stickers.css'
import { slideAway } from './sheetMotion'

/** A sticker at the size players meet it in the picker. Every sticker gets the same box. */
export function StickerTile({ kind, label, onClick, disabled, className, pop, drop }: {
  kind: ReactionKind; label?: string; onClick?: () => void; disabled?: boolean; className?: string; pop?: boolean
  /** Highlight while a dragged sticker is over this tile. */
  drop?: boolean
}) {
  const name = reactionLabels[kind]
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label ?? name}
      className={cn('flex min-h-28 w-full flex-col items-center justify-center gap-1 rounded-2xl bg-white p-2 text-center ring-2 ring-line press disabled:opacity-60', drop && 'scale-105 ring-[var(--orange)]', className)}>
      <span className={cn('[&_svg]:size-16', pop && 'sticker-pop')}><ReactionSticker kind={kind} /></span>
      <span className="text-xs font-bold leading-4">{name}</span>
    </button>
  )
}

/**
 * The replacement sheet. Tapping a sticker you are not wearing asks «هتبدّله بمين؟»; tapping one you wear asks
 * «اختار استيكر مكانه». The choice applies at once: no save step, no empty slot, no duplicate.
 */
export function StickerSheet() {
  const target = useStickerTarget()
  const s = useStickers()
  const ref = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = target !== null

  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) { setError(null); d.showModal() }
    if (!open && d?.open) d.close()
  }, [open])

  if (!target) return <dialog ref={ref} />
  const incoming = 'kind' in target ? target.kind : null
  const slot = 'slot' in target ? target.slot : null
  const wornAt = incoming ? s.equipped.find(e => e.kind === incoming)?.slot ?? null : null
  const replaceable = slot ? s.owned.filter(o => o.equipped_slot === null) : []

  const close = () => slideAway(ref.current, closeStickerSheet)
  const choose = async (at: StickerSlot, kind: ReactionKind) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      if (await replaceSticker(at, kind)) close()
    } catch (e) {
      // The store already re-read the server, so the sheet now shows what is really equipped.
      setError(errorMessage(e))
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="sticker-sheet-title"
      className="sheet-up fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[94dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white text-ink backdrop:bg-ink/60"
      onCancel={e => { e.preventDefault(); if (!pending) close() }}
      onClick={e => { if (e.target === e.currentTarget && !pending) close() }}>
      <div className="px-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <header className="flex items-center justify-between py-2">
          <h2 id="sticker-sheet-title" className="text-xl font-bold">{incoming ? 'هتبدّله بمين؟' : 'اختار استيكر مكانه'}</h2>
          <Button aria-label="اقفل" size="icon" variant="ghost" disabled={pending} onClick={close}><X /></Button>
        </header>
        {s.status !== 'ready' ? (
          <p role="status" className="py-8 text-center text-sm text-ink-soft">ثانية…</p>
        ) : incoming ? (
          wornAt ? (
            <p role="status" className="py-6 text-center text-sm font-bold text-success">ده لابسه دلوقتي.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 pt-1">
              {s.equipped.map(e => (
                <li key={e.slot}>
                  <StickerTile kind={e.kind} label={`بدّل ${reactionLabels[e.kind]}`} disabled={pending} onClick={() => choose(e.slot, incoming)} />
                </li>
              ))}
            </ul>
          )
        ) : replaceable.length === 0 ? (
          <p role="status" className="py-6 text-center text-sm text-ink-soft">مفيش استيكرات تانية معاك. اشتري من الكشك.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 pt-1">
            {replaceable.map(o => (
              <li key={o.kind}><StickerTile kind={o.kind} disabled={pending} onClick={() => choose(slot!, o.kind)} /></li>
            ))}
          </ul>
        )}
        {error && <p role="alert" className="mt-3 rounded-xl bg-bg p-3 text-sm font-semibold text-error">{error}</p>}
      </div>
    </dialog>
  )
}
