export interface Limb { upper: number; fore: number }

/**
 * Two bones from the origin to a target, in the drawing's own terms: a limb drawn pointing down the +y axis and turned
 * with SVG rotate(). Returns the turn of the upper bone and of the lower one relative to it, in degrees. `bend` picks
 * which way the elbow points.
 */
export function reach(dx: number, dy: number, { upper, fore }: Limb, bend: 1 | -1 = 1) {
  const far = upper + fore - 0.01
  const d = Math.min(far, Math.max(Math.abs(upper - fore) + 0.01, Math.hypot(dx, dy)))
  const toward = Math.atan2(-dx, dy)
  const open = Math.acos(Math.min(1, Math.max(-1, (upper * upper + d * d - fore * fore) / (2 * upper * d))))
  const a1 = toward + bend * open
  const ex = -Math.sin(a1) * upper
  const ey = Math.cos(a1) * upper
  const a2 = Math.atan2(-(-Math.sin(toward) * d - ex), Math.cos(toward) * d - ey) - a1
  const deg = 180 / Math.PI
  return { a1: a1 * deg, a2: a2 * deg }
}
