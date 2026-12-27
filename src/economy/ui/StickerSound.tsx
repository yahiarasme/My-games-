import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Square, Volume2 } from 'lucide-react'
import type { ReactionKind } from '@/lib/types'

// One short, explicitly requested preview across cards and sheets. Never touch room preferences.
let stopCurrent: (() => void) | null = null

export function StickerSound({ kind, name, detail = false }: {
  kind: ReactionKind; name: string; detail?: boolean
}) {
  const stop = useRef<(() => void) | null>(null)
  const [state, setState] = useState<'idle' | 'playing' | 'failed'>('idle')
  const playing = state === 'playing'
  const failed = state === 'failed'
  const action = playing ? 'وقّف الصوت' : failed ? 'جرّب تاني' : 'اسمع الصوت'

  useEffect(() => () => {
    stop.current?.()
  }, [kind])

  function toggle() {
    const wasActive = !!stop.current
    stopCurrent?.()
    if (wasActive) return
    const clip = new Audio(`${import.meta.env.BASE_URL}sounds/reaction-${kind}.mp3`)
    stop.current = stopCurrent = cancel
    function cancel() { clip.pause(); finish() }
    function finish(error = false) {
      if (stop.current !== cancel) return
      stop.current = stopCurrent = null
      setState(error ? 'failed' : 'idle')
      document.removeEventListener('visibilitychange', hide)
    }
    function hide() { if (document.hidden) cancel() }
    document.addEventListener('visibilitychange', hide)
    clip.onended = () => finish()
    clip.onerror = () => finish(true)
    setState('playing')
    void clip.play().catch(() => finish(true))
  }

  return (
    <button type="button" onClick={toggle} aria-label={`${action}، ${name}`} title={action}
      className={`inline-flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ink
        ${detail ? 'gap-2 px-4 py-2 text-sm font-bold' : 'absolute start-0.5 top-0.5 size-9'}
        ${playing ? 'bg-ink text-white' : failed ? 'bg-bg text-error' : 'bg-bg text-ink hover:bg-yellow'}`}>
      {playing ? <Square size={14} fill="currentColor" /> : failed ? <RotateCcw size={18} /> : <Volume2 size={18} />}
      {detail && action}
    </button>
  )
}
