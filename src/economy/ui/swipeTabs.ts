import { useLayoutEffect, useRef, useState, type TouchEvent } from 'react'

/** Tabs read right to left: tab n+1 sits to the left, so pulling the page right (positive px) brings it in. */
export const rubber = (index: number, last: number, px: number) =>
  (index === 0 && px < 0) || (index === last && px > 0) ? px * 0.25 : px

/** Where a released page lands: a pull of 30% of the width or a quick flick turns it, anything less goes back. */
export function landing(index: number, last: number, px: number, velocity: number, width: number) {
  const flick = Math.abs(velocity) > 0.45 && Math.sign(velocity) === Math.sign(px) && Math.abs(px) > 24
  const step = Math.abs(px) >= width * 0.3 || flick ? Math.sign(px) : 0
  return Math.min(last, Math.max(0, index + step))
}

const SETTLE: KeyframeAnimationOptions = { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' }

/**
 * Pages that follow the finger, with a pill that slides along. The finger moves the page through refs, so nothing
 * re-renders during a pull; neighbours are mounted only while `moving`.
 */
export function useSwipeTabs(count: number, start: number) {
  const [index, setIndex] = useState(start)
  const [moving, setMoving] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const from = useRef<number | null>(null)
  const running = useRef<Animation[]>([])
  const pull = useRef<{ x: number; y: number; axis: 'x' | 'y' | null; base: number; px: number; lastX: number; lastT: number; v: number } | null>(null)
  const last = count - 1

  const width = () => track.current?.clientWidth || 1
  const page = (px: number) => `translateX(${px}px)`
  const mark = (px: number) => `translateX(${-(index + px / width()) * 100}%)`
  const place = (px: number) => {
    if (track.current) track.current.style.transform = px ? page(px) : ''
    if (pill.current) pill.current.style.transform = mark(px)
  }
  const now = () => (track.current ? new DOMMatrix(getComputedStyle(track.current).transform).m41 : 0)
  const stop = () => { running.current.forEach(a => a.cancel()); running.current = [] }
  const settle = (px: number) => {
    stop()
    place(0)
    if (!track.current || !pill.current || !px || matchMedia('(prefers-reduced-motion: reduce)').matches) return setMoving(false)
    const slide = track.current.animate({ transform: [page(px), page(0)] }, SETTLE)
    running.current = [slide, pill.current.animate({ transform: [mark(px), mark(0)] }, SETTLE)]
    slide.onfinish = () => setMoving(false)
  }

  useLayoutEffect(() => {
    if (from.current === null) return place(0)
    const px = from.current
    from.current = null
    settle(px)
    // Only a tab change moves the page from here; a pull places it directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  const go = (next: number, px = now()) => {
    if (next === index) return settle(px)
    from.current = px + (index - next) * width()
    setMoving(true)
    setIndex(next)
  }

  const release = (turn: boolean, at = 0) => {
    const p = pull.current
    pull.current = null
    if (p?.axis === 'x') {
      // Holding still before letting go is not a flick.
      const v = at - p.lastT > 80 ? 0 : p.v
      go(turn ? landing(index, last, p.px, v, width()) : index, p.px)
    }
  }
  const touch = {
    onTouchStart: (e: TouchEvent) => {
      if (e.touches.length > 1) return release(false)
      const { clientX: x, clientY: y } = e.touches[0]
      pull.current = { x, y, axis: null, base: 0, px: 0, lastX: x, lastT: e.timeStamp, v: 0 }
    },
    onTouchMove: (e: TouchEvent) => {
      const p = pull.current
      if (!p) return
      const { clientX: x, clientY: y } = e.touches[0]
      if (!p.axis) {
        const dx = Math.abs(x - p.x), dy = Math.abs(y - p.y)
        if (Math.max(dx, dy) < 8) return
        p.axis = dx > dy * 1.5 ? 'x' : 'y'
        if (p.axis === 'x') { p.base = now(); stop(); setMoving(true) }
      }
      if (p.axis !== 'x') return
      p.v = (x - p.lastX) / Math.max(1, e.timeStamp - p.lastT)
      p.lastX = x
      p.lastT = e.timeStamp
      p.px = rubber(index, last, p.base + x - p.x)
      place(p.px)
    },
    onTouchEnd: (e: TouchEvent) => release(true, e.timeStamp),
    onTouchCancel: () => release(false),
  }
  return { index, moving, go, track, pill, touch }
}
