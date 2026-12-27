import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useAction } from '@/hooks/useAction'
import type { AnswerReaction, ReactionKind } from '@/lib/types'
import { ReactionSticker as Sticker, reactionLabels as labels } from './ReactionSticker'
import { equippedKinds, sendReaction, useStickers } from '@/economy/stickerStore'
import reactionStyles from './reactions.css?inline'

const empty: AnswerReaction[] = []
export const ReactionRoom = createContext<{ id: string; refresh: () => Promise<void> } | null>(null)

export function AnswerReactions({ target, name, mine, reactions = empty }: {
  target: string; name: string; mine: boolean; reactions?: AnswerReaction[]
}) {
  const room = useContext(ReactionRoom)
  // The picker offers exactly what the player wears: three stickers, in the order of their slots.
  const kinds = equippedKinds(useStickers())
  const dialog = useRef<HTMLDialogElement>(null)
  const { run, busy, error } = useAction(room?.refresh)
  const previous = useRef(reactions)
  const [bursts, setBursts] = useState<Partial<Record<ReactionKind, number>>>({})
  const hold = useRef<{ id: number; x: number; y: number; timer: number } | null>(null)
  function cancelHold() {
    if (hold.current) window.clearTimeout(hold.current.timer)
    hold.current = null
  }
  useEffect(() => {
    window.addEventListener('blur', cancelHold)
    return () => {
      cancelHold()
      window.removeEventListener('blur', cancelHold)
    }
  }, [])

  const selected = reactions.find(r => r.mine)?.kind

  useEffect(() => {
    const added = reactions.filter(r => r.total > (previous.current.find(old => old.kind === r.kind)?.total ?? 0))
    previous.current = reactions
    if (added.length && !document.hidden) {
      const now = Date.now()
      setBursts(old => ({ ...old, ...Object.fromEntries(added.map(r => [r.kind, now])) }))
    }
  }, [reactions])

  // Some browsers disable animations and never dispatch animationend.
  useEffect(() => {
    const active = Object.entries(bursts).filter(([, time]) => time != null)
    if (!active.length) return
    const timeout = window.setTimeout(() => {
      const cutoff = Date.now() - 1600
      setBursts(current => Object.fromEntries(
        Object.entries(current).filter(([, time]) => time != null && time > cutoff)
      ))
    }, Math.max(0, Math.min(...active.map(([, time]) => Number(time))) + 1600 - Date.now()))
    return () => window.clearTimeout(timeout)
  }, [bursts])

  if (!room) return null
  function open() {
    const el = dialog.current
    if (!el || el.open) return
    const box = el.closest('li')!.getBoundingClientRect()
    el.showModal()
    const top = box.top - el.offsetHeight - 6
    el.style.top = Math.max(8, Math.min(top > 8 ? top : box.bottom + 6, innerHeight - el.offsetHeight - 8)) + 'px'
  }

  return (
    <>
      {/* Ship the styles with the matching sticker code, even in cached room pages. */}
      <style href="answer-reactions" precedence="reactions">{reactionStyles}</style>
      {!mine && (
        <>
          <button type="button" aria-label={`تفاعل مع إجابة ${name}`} aria-haspopup="dialog"
            disabled={busy} className="reaction-target absolute inset-0 focus-visible:outline-2"
            onPointerDown={e => {
              cancelHold()
              if (!e.isPrimary || e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              hold.current = {
                id: e.pointerId, x: e.clientX, y: e.clientY,
                timer: window.setTimeout(() => {
                  hold.current = null
                  open()
                }, 450),
              }
            }}
            onPointerMove={e => {
              const start = hold.current
              if (start?.id === e.pointerId && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancelHold()
            }}
            onPointerUp={cancelHold} onPointerCancel={cancelHold} onLostPointerCapture={cancelHold}
            onContextMenu={e => e.preventDefault()}
            onClick={e => { if (e.detail === 0) open() }}
          />
          <dialog ref={dialog} aria-label={`تفاعل مع إجابة ${name}`} className="reaction-picker"
            onPointerDown={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
            <div className="grid grid-cols-3 gap-1 p-2">
              {kinds.map(kind => (
                <button key={kind} type="button" aria-label={labels[kind]} data-kind={kind} aria-pressed={selected === kind}
                  onClick={() => {
                    dialog.current?.close()
                    void run(() => sendReaction(room.id, target, selected === kind ? null : kind))
                  }}>
                  <Sticker kind={kind} />
                  <span>{labels[kind]}</span>
                </button>
              ))}
              {/* Sent before the sticker was put away: it can no longer be picked, only removed. */}
              {selected && !kinds.includes(selected) && (
                <button type="button" className="col-span-3"
                  onClick={() => {
                    dialog.current?.close()
                    void run(() => sendReaction(room.id, target, null))
                  }}>
                  شيل «{labels[selected]}»
                </button>
              )}
            </div>
          </dialog>
        </>
      )}
      {reactions.length > 0 && (
        <span className="pointer-events-none flex flex-wrap justify-end gap-1 pt-1" aria-live="polite">
          {reactions.map(r => (
            <span key={r.kind} className="reaction-chip" data-kind={r.kind} data-mine={r.mine}>
              <Sticker kind={r.kind} /><span className="text-[11px]">{labels[r.kind]} </span>{r.total}
              {bursts[r.kind] && (
                <span key={bursts[r.kind]} aria-hidden className="reaction-burst hidden" data-kind={r.kind}
                  onAnimationEnd={e => {
                    if (e.target === e.currentTarget) setBursts(old => ({ ...old, [r.kind]: undefined }))
                  }}>
                  <Sticker kind={r.kind} /><span>{labels[r.kind]}</span>
                </span>
              )}
            </span>
          ))}
        </span>
      )}
      {error && <span role="alert" className="block text-xs text-error">{error}</span>}
    </>
  )
}
