import { SmilePlus } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import type { AnswerReaction, ReactionKind } from '@/lib/types'
import './reactions.css'

const labels = { pro: 'يا حريف!', laugh: 'أحلى فتي', doubt: 'جبتها منين؟' }
const kinds = Object.keys(labels) as ReactionKind[]
const empty: AnswerReaction[] = []
export const ReactionRoom = createContext<{ id: string; refresh: () => Promise<void> } | null>(null)

function Sticker({ kind }: { kind: ReactionKind }) {
  return <img alt="" draggable="false" src={`${import.meta.env.BASE_URL}reactions/${kind}.webp`} />
}

export function AnswerReactions({ target, name, mine, reactions = empty }: {
  target: string; name: string; mine: boolean; reactions?: AnswerReaction[]
}) {
  const room = useContext(ReactionRoom)
  const dialog = useRef<HTMLDialogElement>(null)
  const { run, busy, error } = useAction(room?.refresh)
  const previous = useRef(reactions)
  const [bursts, setBursts] = useState<Partial<Record<ReactionKind, number>>>({})
  const selected = reactions.find(r => r.mine)?.kind

  useEffect(() => {
    const added = reactions.filter(r => r.total > (previous.current.find(old => old.kind === r.kind)?.total ?? 0))
    previous.current = reactions
    if (added.length && !document.hidden) {
      const now = Date.now()
      setBursts(old => ({ ...old, ...Object.fromEntries(added.map(r => [r.kind, now])) }))
    }
  }, [reactions])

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
      {!mine && (
        <>
          <button type="button" aria-label={`تفاعل مع إجابة ${name}`} aria-haspopup="dialog"
            onClick={open} disabled={busy}
            className="absolute inset-0 rounded-lg focus-visible:outline-2">
            <SmilePlus aria-hidden className="absolute start-0 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
          </button>
          <dialog ref={dialog} aria-label={`تفاعل مع إجابة ${name}`} className="reaction-picker"
            onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
            <div className="grid grid-cols-3 gap-1 p-2">
              {kinds.map(kind => (
                <button key={kind} type="button" aria-label={labels[kind]} data-kind={kind} aria-pressed={selected === kind}
                  onClick={() => {
                    dialog.current?.close()
                    void run(() => api.reactToAnswer(room.id, target, selected === kind ? null : kind))
                  }}>
                  <Sticker kind={kind} />
                  <span>{labels[kind]}</span>
                </button>
              ))}
            </div>
          </dialog>
        </>
      )}
      {reactions.length > 0 && (
        <span className="pointer-events-none flex flex-wrap justify-end gap-1 pt-1" aria-live="polite">
          {reactions.map(r => (
            <span key={r.kind} className="reaction-chip" data-mine={r.mine}>
              <Sticker kind={r.kind} /><span className="text-[11px]">{labels[r.kind]} </span>{r.total}
              {bursts[r.kind] && (
                <span key={bursts[r.kind]} aria-hidden className="reaction-burst" data-kind={r.kind}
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
