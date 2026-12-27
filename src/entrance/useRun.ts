import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { EntranceProps } from './types'

/** Paints one moment. `t` is in seconds, `x` and `y` are where to land, in canvas units. */
export type Draw = (t: number, x: number, y: number, visible: boolean) => void

// Every scene is drawn on the same 390 × 844 canvas. The middle 610 units are always on screen.
const WIDTH = 390
const HEIGHT = 844
const SAFE_HEIGHT = 610

/** The clock, the sound and the clean-up shared by every entrance. The entrance itself only draws. */
export function useRun(
  ref: RefObject<HTMLDivElement | null>,
  { player, sound, done, preview, landing }: EntranceProps,
  show: {
    /** public/sounds file */
    clip: string
    duration: number
    /** The single frame shown with reduced motion, in seconds. */
    still: number
    /** Least time between two frames, in ms. */
    step: number
    /** Where to end when the player's row is not on screen, and when to fade there (ms). */
    away: { y: number; from: number; to: number }
    animate: (root: HTMLElement) => Draw
  },
) {
  const finish = useRef(done)
  const silenced = useRef(!sound)
  const { clip, duration, still, step, away, animate } = show
  useLayoutEffect(() => {
    finish.current = done
  })
  useLayoutEffect(() => {
    if (!sound) silenced.current = true
    if (silenced.current) return
    const audio = new Audio(import.meta.env.BASE_URL + 'sounds/' + clip)
    const from = performance.now()
    // A slow download starts late. Join the picture where it is instead of trailing behind it.
    const join = () => {
      const late = (performance.now() - from) / 1000
      if (late - audio.currentTime > 0.15) audio.currentTime = late
    }
    audio.addEventListener('playing', join, { once: true })
    void audio.play().catch(() => {})
    return () => {
      audio.removeEventListener('playing', join)
      audio.pause()
    }
  }, [sound, clip])

  useLayoutEffect(() => {
    const root = ref.current!
    const canvas = root.querySelector<HTMLElement>('.ride-canvas')!
    const draw = animate(root)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let frame = 0,
      last = -100
    function tick(now: number) {
      const elapsed = now - start
      if (elapsed >= (reduced ? 1500 : duration) || document.hidden) {
        finish.current()
        return
      }
      frame = requestAnimationFrame(tick)
      if (now - last < step) return
      last = now
      const bounds = root.getBoundingClientRect()
      const scale = Math.min(bounds.width / WIDTH, bounds.height / SAFE_HEIGHT, 1.22)
      if (!scale) return
      canvas.style.transform = `translate(-50%,-50%) scale(${scale})`
      const goal = preview ? landing?.current : document.getElementById('ride-to-' + player.id)
      const dest = goal?.getBoundingClientRect()
      const visible = !!dest && dest.top > 0 && dest.bottom < innerHeight
      const x = visible ? WIDTH / 2 + (dest.left + dest.width / 2 - bounds.left - bounds.width / 2) / scale : WIDTH / 2
      const y = visible ? HEIGHT / 2 + (dest.top + dest.height / 2 - bounds.top - bounds.height / 2) / scale : away.y
      draw(reduced ? still : elapsed / 1000, x, y, visible)
      if (!visible && elapsed > away.from)
        canvas.style.opacity = String(Math.max(0, (away.to - elapsed) / (away.to - away.from)))
    }
    tick(start)
    const hide = () => {
      if (document.hidden) finish.current()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [ref, player.id, preview, landing, duration, still, step, away, animate])
}
