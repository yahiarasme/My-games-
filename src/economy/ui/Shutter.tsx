import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import './shutter.css'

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
