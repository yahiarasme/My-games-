// Small helpers shared by the celebrations' timelines. Timing vocabulary lives in src/entrance/motion.ts.
import { clamp, mix } from '@/entrance/motion'

export interface Limb { upper: number; fore: number }

/**
 * Two bones from the origin to a target, in the drawing's own terms: a limb drawn pointing down the +y axis and turned
 * with SVG rotate(). Returns the turn of the upper bone and of the lower one relative to it, in degrees. `bend` picks
 * which way the elbow or knee points.
 */
export function reach(dx: number, dy: number, { upper, fore }: Limb, bend: 1 | -1 = 1) {
  const far = upper + fore - 0.01
  const d = Math.min(far, Math.max(Math.abs(upper - fore) + 0.01, Math.hypot(dx, dy)))
  const toward = Math.atan2(-dx, dy)
  const open = Math.acos(Math.min(1, Math.max(-1, (upper * upper + d * d - fore * fore) / (2 * upper * d))))
  const a1 = toward + bend * open
  const ex = -Math.sin(a1) * upper
  const ey = Math.cos(a1) * upper
  const tx = Math.min(d, far) * -Math.sin(toward)
  const ty = Math.min(d, far) * Math.cos(toward)
  const a2 = Math.atan2(-(tx - ex), ty - ey) - a1
  const deg = 180 / Math.PI
  return { a1: a1 * deg, a2: a2 * deg }
}

/** A cloth or a sheet of paper: the corners of a w × h sheet, hung from its top edge, rippling toward its free end. */
export function sheet(w: number, h: number, ripple: number, phase: number, lift = 0) {
  const n = 6
  const top: string[] = []
  const bottom: string[] = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const x = (u - 0.5) * w
    const wave = Math.sin(phase + u * 5.2) * ripple * (0.35 + u * 0.65)
    top.push(`${x.toFixed(1)} ${(wave * 0.4 - lift * (1 - Math.abs(u - 0.5) * 2)).toFixed(1)}`)
    bottom.push(`${x.toFixed(1)} ${(h + wave - lift * 0.5).toFixed(1)}`)
  }
  return `M${top.join('L')}L${bottom.reverse().join('L')}Z`
}

/** Lerps between two numbers by a clamped 0 → 1 progress, with the easing already applied. */
export const lerp = (a: number, b: number, u: number) => mix(a, b, clamp(u))
