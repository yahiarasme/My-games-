import { arc, back, knock, mix, rnd, smooth, span, swing, TAU } from '@/entrance/motion'
import { reach } from '../kit'
import { stageOf } from '../stage'
import type { Draw, Spot } from '../types'
import beats from './beats.json'
import { DURATION } from '.'

const B = beats
const S = 0.5
/** From the step to the shoulders the winner sits on, then to the collar. */
const SHOULDER = 50
const TALL = SHOULDER + 72 * S
const ARM = { upper: 36, fore: 38 }
/** One clap. The drum, the hands and everybody's knees agree on it. */
export const BEAT = 0.36
export const PAPERS = 20

/** How high a throw that leaves the shoulders at `at` has the winner now. */
const AIR = 0.46
const toss = (t: number, at: number) => arc(span(t, at, AIR))

/** The street finds its champion: two neighbours get under the winner, everyone claps, and up it goes, twice. */
export function animate(spot: Spot): Draw {
  const { put, set, show, presence, head, crown, name, others, word } = stageOf(spot, DURATION, TALL)

  return (t) => {
    const k = presence(t)
    const calm = Math.min(1, Math.max(0, k))
    const leave = smooth(span(t, B.leave, 0.28))
    const up = back(span(t, B.gather, 0.3), 1.5) * (1 - leave)
    name(k)

    // ── The street moves on the beat
    const party = smooth(span(t, B.lift, 0.2)) * (1 - leave)
    const phase = (t - B.lift) / BEAT
    const bounce = Math.abs(Math.sin(phase * Math.PI)) * party
    const sway = Math.sin(phase * Math.PI) * party
    const high = 19 * toss(t, B.toss0) + 23 * toss(t, B.toss1)
    // Knees bend before each throw, and again when the winner comes back.
    const load = [B.toss0, B.toss1].reduce((sum, at) => sum + arc(span(t, at - 0.2, 0.2)) + knock(t - at - AIR, 10) * (t > at + AIR ? 1 : 0), 0)

    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const key = 'man' + i
      put(key, side * (22 + 40 * (1 - Math.min(1, up))), 0, side * 1.5 + 3 * sway, 0.52 * Math.max(0, up), 0.52 * Math.max(0, up) * (1 - 0.12 * load - 0.035 * bounce))
      show(key, Math.min(1, up * 2))
      put(key + 'Face', 0, 0, side * 9 + 6 * sway - side * 8 * (high > 4 ? 1 : 0))
      put(key + 'Mouth', 0, -4, 0, 1, 0.5 + 0.8 * bounce)
    }

    // ── The winner: seated, thrown, seated again
    const lift = high + 3 * bounce - 7 * load
    const lean = 4 * sway + 3 * Math.sin(t * 5) * (high > 1 ? 1 : 0)
    put('body', 0, -TALL * k - lift, lean * calm, S * calm, S * k)
    show('body', Math.min(1, calm * 2))
    const kick = Math.min(1, high / 14)
    put('legL', 0, 0, 5 + 30 * kick + 6 * sway)
    put('legR', 0, 0, -5 - 30 * kick + 6 * sway)
    head(k, -0.5 * lean, -lift, lean * 1.3, 1, 1 - 0.05 * Math.min(1, load) + 0.03 * kick)
    crown(k, -0.8 * lean, -lift + 3 * kick, lean * 1.6 + 7 * swing(t - B.toss0 - AIR, 3, 5) + 7 * swing(t - B.toss1 - AIR, 3, 5))

    // One fist for the street, one hand with the scarf
    const cheer = smooth(span(t, 0.14, 0.24)) * (1 - leave)
    const spin = (t - 0.3) * TAU * 1.5
    const point = (side: 'L' | 'R', x: number, y: number) => {
      const sx = side === 'L' ? -34 : 34
      const a = reach(x - sx, y - 12, ARM, side === 'L' ? -1 : 1)
      put('arm' + side, 0, 0, a.a1)
      put('fore' + side, 0, 0, a.a2)
    }
    point('L', mix(-46, -88, cheer), mix(66, -34 - 14 * bounce - 8 * kick, cheer))
    const hx = mix(46, 92 + 6 * Math.cos(spin), cheer)
    const hy = mix(66, -40 + 6 * Math.sin(spin), cheer)
    point('R', hx, hy)
    // The scarf follows the hand around, a step behind
    const wx = hx * S - 0.6 * lean
    const wy = -TALL * k - lift + hy * S
    const size = 34 * cheer
    const tip = (lag: number, far: number) => [wx + Math.cos(spin - lag) * size * far, wy + Math.sin(spin - lag) * size * far * 0.62 - 4 * far] as const
    const [a, b, c, e] = [tip(0.5, 0.55), tip(0.95, 1), tip(1.5, 0.92), tip(1.05, 0.4)]
    set('scarf', 'd', `M${wx.toFixed(1)} ${wy.toFixed(1)}Q${a.map((v) => v.toFixed(1)).join(' ')} ${b.map((v) => v.toFixed(1)).join(' ')}L${c.map((v) => v.toFixed(1)).join(' ')}Q${e.map((v) => v.toFixed(1)).join(' ')} ${wx.toFixed(1)} ${wy.toFixed(1)}Z`)
    show('scarf', cheer)

    // ── Flags across the street
    const hung = back(span(t, 0.06, 0.36), 1.3) * (1 - leave)
    for (let i = 0; i < 2; i++) {
      const x = i ? 8 : -158
      put('flags' + i, x, -212 + 58 * hung, (i ? 5 : -5) * Math.sin(t * 2.6 + i) * 0.4 + (i ? -7 : 7), 1, Math.max(0.01, 0.2 + 0.8 * hung))
      show('flags' + i, Math.min(1, Math.max(0, hung)))
    }

    // ── The ones who clap, and the two rivals, who cannot help it
    const open = Math.abs(Math.sin(phase * Math.PI))
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1
      const pop = back(span(t, 0.16 + i * 0.08, 0.28), 1.6) * (1 - leave)
      const key = 'fan' + i
      const x = side * 49
      const y = -4 * bounce
      put(key, x, y, side * 6 - 5 * sway, 0.5 * Math.max(0, pop))
      show(key, Math.min(1, Math.max(0, pop) * 2))
      put(key + 'Face', 0, 0, -8 * sway)
      put(key + 'Mouth', 0, -4, 0, 1, 0.5 + 0.9 * bounce)
      put(key + 'L', 0, 0, 160 + 32 * open)
      put(key + 'R', 0, 0, -160 - 32 * open)
      const snap = t > B.lift && t < B.leave ? knock(((phase % 1) + 1) % 1 * BEAT, 13) : 0
      put('clap' + i, x + side * 4, y - 53, 0, 0.8 + 0.5 * (1 - snap))
      show('clap' + i, snap)
    }
    others((_, i) => `translateY(${(-9 * bounce).toFixed(1)}px) rotate(${((i % 2 ? -1 : 1) * 9 * sway).toFixed(2)}deg)`)

    // ── Cut paper from the balconies
    for (let i = 0; i < PAPERS; i++) {
      const s = t - B.toss0 - rnd(i + 11) * 1.3
      const x = (rnd(i + 60) - 0.5) * 270
      put('paper' + i, x + 9 * Math.sin(s * 5 + i), -190 + (110 + 60 * rnd(i + 4)) * s, 260 * s * (i % 2 ? 1 : -1), Math.cos(s * 8 + i), 1)
      show('paper' + i, s <= 0 ? 0 : Math.min(1, s * 8) * (1 - span(s, 1, 0.35)) * (1 - leave))
    }

    const [first, second] = spot.words
    word('w0', t, B.word0, first.x, first.y, first.x > second.x ? 4 : -2, 1.15)
    word('w1', t, B.word1, second.x, second.y, -4, 1.08)
  }
}
