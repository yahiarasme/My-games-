import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import './shutter.css'

const KEY = 'qeshta:kiosk-opened'
const today = () => new Date().toDateString()

/** الكشك opens its shutter on the first visit of the day on this device. True until it is up. */
export function useOpening() {
  const [opening, setOpening] = useState(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    try { return localStorage.getItem(KEY) !== today() } catch { return false }
  })
  useEffect(() => { try { localStorage.setItem(KEY, today()) } catch { /* optional */ } }, [])
  return [opening, () => setOpening(false)] as const
}

/** Drawn over the shelves only. It never waits long for the catalog, and a tap clears it at once. */
export function Shutter({ ready, done }: { ready: boolean; done: () => void }) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 900)
    return () => clearTimeout(t)
  }, [])
  const up = ready || late
  return (
    <div aria-hidden="true" data-shutter className={cn('shutter', up && 'is-up')} onClick={done}
      onAnimationEnd={e => { if (e.animationName === 'awning-away') done() }}>
      <div className="shutter-awning">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>
      <div className="shutter-door" />
    </div>
  )
}
