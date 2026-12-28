import { arc, back, into, knock, mix, out, rnd, smooth, span, swing, TAU } from '@/entrance/motion'
import { reach } from '../kit'
import { stageOf } from '../stage'
import type { Draw, Spot } from '../types'
import beats from './beats.json'
import { DURATION } from '.'

const B = beats
const S = 0.52
/** Soles to collar. */
const TALL = 138 * S
const ARM = { upper: 44, fore: 48 }
export const STARS = 5
export const FLASHES = 5

/**
 * The first step is a ring. Two quick ones to one side, a slow wind-up, and the one that ends it. Then the belt comes
 * down and goes up again, over the champion's head.
 */
export function animate(spot: Spot): Draw {
  const { put, set, show, presence, head, crown, name, others, word } = stageOf(spot, DURATION, TALL)
  // The big one goes toward the second place, wherever that is; the jabs go the other way.
  const near = spot.others.filter((o) => Math.abs(o.x) < 130)
  const dir = Math.sign(near[0]?.x ?? 1) || 1
  const target = near.find((o) => Math.sign(o.x) === dir)
  const jabbed = near.find((o) => Math.sign(o.x) === -dir)
  /** The middle of a neighbour's head. */
  const face = (o: { top: number }) => o.top + 26 + 32

  return (t) => {
    const k = presence(t)
    const calm = Math.min(1, Math.max(0, k))
    const leave = smooth(span(t, B.leave, 0.28))
    name(k)
    const since = t - B.hit
    const hit = knock(since, 8)

    // ── The ring goes up; the ropes feel every punch
    const built = back(span(t, B.ring, 0.26), 1.5) * (1 - leave)
    const shake = 5 * swing(t - B.jab0 - 0.06, 9, 9) + 5 * swing(t - B.jab1 - 0.06, 9, 9) + 11 * swing(since, 8, 6)
    put('mat', 0, 2 * hit, 0, 1, Math.max(0.01, built))
    show('mat', Math.min(1, Math.max(0, built) * 2))
    for (let i = 0; i < 2; i++) put('post' + i, i ? 47 : -47, -3, (i ? 1 : -1) * 2 + 0.25 * shake, 1, Math.max(0.01, built))
    for (let i = 0; i < 3; i++) {
      const y = -3 - (17 + 16 * i) * Math.max(0, built)
      const d = `M-47 ${y.toFixed(1)}Q0 ${(y + 3 + shake * (i % 2 ? -1 : 1)).toFixed(1)} 47 ${y.toFixed(1)}`
      set('line' + i, 'd', d)
      set('cord' + i, 'd', d)
      show('line' + i, Math.min(1, Math.max(0, built) * 2))
      show('cord' + i, Math.min(1, Math.max(0, built) * 2))
    }
    for (let i = 0; i < 2; i++) show('post' + i, Math.min(1, Math.max(0, built) * 2))

    // ── Footwork, two jabs, the wind-up, the hook. All of it drawn for a hook to the right, mirrored when needed.
    const jab = (at: number) => arc(span(t, at, 0.2)) ** 0.7
    const jabs = jab(B.jab0) + jab(B.jab1)
    const wind = smooth(span(t, B.wind, 0.2)) * (1 - span(t, B.hit - 0.09, 0.07))
    const hook = out(span(t, B.hit - 0.09, 0.09)) * (1 - smooth(span(t, B.hit + 0.2, 0.22)))
    const dance = smooth(span(t, 0.16, 0.12)) * (1 - smooth(span(t, B.wind, 0.12)))
    const hop = 4 * Math.abs(Math.sin(t * TAU * 2.1)) * dance
    const champ = smooth(span(t, B.raise, 0.22)) * (1 - leave)
    const beltHit = knock(t - B.belt - 0.2, 10) * (t > B.belt + 0.2 ? 1 : 0)
    const x = dir * (-9 * jabs - 9 * wind + 15 * hook)
    const lean = dir * (-6 * jabs - 13 * wind + 15 * hook) + 2 * Math.sin(t * 7) * champ
    const dip = 5 * wind + 4 * beltHit - 3 * champ
    put('body', x * calm, dip - hop, lean * calm, S * calm * dir, S * k * (1 - 0.05 * wind + 0.03 * champ))
    show('body', Math.min(1, calm * 2))
    put('legL', 0, 0, 9 + 9 * hook + 7 * wind)
    put('legR', 0, 0, -9 - 5 * wind - 5 * hook)
    const over = (TALL + 20) * Math.sin((lean * calm * Math.PI) / 180)
    head(k, x + over, dip - hop, lean * 0.9, 1, 1 - 0.05 * beltHit)

    // Gloves, in the body's own units: guard, jab with the left, hook with the right, then the belt
    const glove = (side: 'L' | 'R', gx: number, gy: number, bend: 1 | -1) => {
      const a = reach(gx - (side === 'L' ? -33 : 33), gy + 124, ARM, bend)
      put('arm' + side, 0, 0, a.a1)
      put('fore' + side, 0, 0, a.a2)
    }
    const caught = smooth(span(t, B.belt + 0.06, 0.16))
    const raised = back(span(t, B.raise, 0.24), 1.4)
    const guard = 3 * Math.sin(t * 15) * dance
    let [lx, ly, rx, ry] = [-24, -106 + guard, 24, -104 - guard]
    lx = mix(lx, -122, jabs)
    ly = mix(ly, -78, jabs)
    rx = mix(mix(rx, 46, wind), 122, hook)
    ry = mix(mix(ry, -72, wind), -92, hook)
    const pump = 4 * Math.sin((t - B.raise) * 13) * smooth(span(t, B.raise + 0.2, 0.1))
    lx = mix(mix(lx, -56, caught), -88, raised)
    rx = mix(mix(rx, 56, caught), 88, raised)
    ly = mix(mix(ly, -84, caught), -186 + pump, raised)
    ry = mix(mix(ry, -84, caught), -186 + pump, raised)
    glove('L', lx, ly, raised > 0.4 ? -1 : 1)
    glove('R', rx, ry, raised > 0.4 ? 1 : -1)

    // ── The belt: falls from above, is caught across the waist, and goes up in an arch
    const fall = span(t, B.belt, 0.2)
    const half = mix(37, 47, raised)
    const baseY = mix(mix(-210, -46, into(fall)) + 3 * beltHit, -106 + 0.5 * pump, raised)
    const bow = mix(-7, 118, raised)
    const at = (u: number) => [mix(-half, half, u), baseY - 2 * u * (1 - u) * bow] as const
    const strap = `M${-half} ${baseY.toFixed(1)}Q0 ${(baseY - bow).toFixed(1)} ${half} ${baseY.toFixed(1)}`
    set('strapA', 'd', strap)
    set('strapB', 'd', strap)
    put('belt', 0, 0, 2 * Math.sin(t * 7) * champ, 1 - 0.7 * leave)
    show('belt', t < B.belt ? 0 : 1 - leave)
    for (let i = 0; i < 2; i++) {
      const u = i ? 0.79 : 0.21
      const [sx, sy] = at(u)
      put('stud' + i, sx, sy, (Math.atan2(-2 * (1 - 2 * u) * bow, 2 * half) * 180) / Math.PI)
    }
    const [px, py] = at(0.5)
    put('plate', px, py, 0, 1.02 + 0.2 * knock(t - B.raise - 0.2, 7) * (t > B.raise + 0.2 ? 1 : 0))

    // The podium's crown gives up its place to the plate, and takes it back
    const off = span(t, B.raise - 0.06, 0.2)
    const home = smooth(span(t, B.leave + 0.06, 0.24))
    crown(k, x + over * 1.2 + dir * 40 * out(off) * (1 - home), dip - hop - 22 * arc(off), lean + 9 * swing(since, 3, 5) + dir * 160 * off * (1 - home), Math.max(1 - into(off), home))

    // ── What it does to the others
    others((ox) => {
      const o = ox === target?.x ? 'target' : ox === jabbed?.x ? 'jabbed' : ''
      if (o === 'jabbed') {
        const a = knock(t - B.jab0 - 0.08, 8) * (t > B.jab0 + 0.08 ? 1 : 0) + knock(t - B.jab1 - 0.08, 7) * (t > B.jab1 + 0.08 ? 1 : 0)
        const dizzy = 5 * Math.sin(t * 7) * smooth(span(t, B.jab1 + 0.2, 0.3)) * (1 - leave)
        return `translateX(${(-dir * 11 * a).toFixed(1)}px) rotate(${(-dir * 20 * a + dizzy).toFixed(2)}deg)`
      }
      if (o === 'target') {
        // Up, round, and flat on the step
        const u = span(t, B.hit, 0.44)
        const flat = u * (1 - smooth(span(t, B.leave, 0.26)))
        const land = t - B.hit - 0.44
        return `translate(${(dir * (16 * out(u)) * (flat > 0 ? flat : 0)).toFixed(1)}px,${(-40 * arc(u) + 13 * flat - 7 * Math.abs(swing(land, 3, 7))).toFixed(1)}px) rotate(${(dir * (360 * smooth(u) + 82 * u) * (t < B.leave ? 1 : flat * (82 / 442))).toFixed(2)}deg) scale(${(1 - 0.08 * flat).toFixed(3)},${(1 - 0.08 * flat - 0.1 * knock(land, 12) * (land > 0 ? 1 : 0)).toFixed(3)})`
      }
      return ''
    })
    const bursts = [[jabbed, B.jab0 + 0.07, 0.42], [jabbed, B.jab1 + 0.07, 0.52], [target, B.hit, 1.15]] as const
    bursts.forEach(([o, when, size], i) => {
      const u = span(t, when, i === 2 ? 0.34 : 0.17)
      const way = i === 2 ? dir : -dir
      put('burst' + i, o ? o.x - way * 28 : 0, o ? face(o) : 0, 20 * i + 25 * u, size * (0.5 + 0.7 * out(u)))
      show('burst' + i, o && u > 0 ? 1 - span(u, 0.6, 0.4) : 0)
    })
    for (let i = 0; i < STARS; i++) {
      const a = (t - B.hit) * 5 + (i / STARS) * TAU
      const on = target ? smooth(span(t, B.hit + 0.42, 0.14)) * (1 - leave) : 0
      put('star' + i, (target?.x ?? 0) + dir * 6 + 34 * Math.cos(a), (target ? face(target) : 0) - 16 + 8 * Math.sin(a), 60 * a, on * (0.95 + 0.3 * Math.sin(a)))
      show('star' + i, on)
    }
    for (let i = 0; i < FLASHES; i++) {
      const u = span(t, B.raise + 0.16 + i * 0.17, 0.2)
      put('flash' + i, (i % 2 ? 1 : -1) * (58 + 18 * rnd(i + 2)), -150 - 34 * rnd(i + 8), 45 * u, 1.3 * arc(u))
      show('flash' + i, arc(u))
    }

    const [first, second] = spot.words
    word('w0', t, B.word0, first.x, first.y, first.x > second.x ? 4 : -2, 0.88)
    word('w1', t, B.word1, second.x, second.y, -4, 0.88)
  }
}
