import { arc, back, knock, mix, out, rnd, smooth, span, swing, TAU } from '@/entrance/motion'
import { stageOf } from '../stage'
import type { Draw, Spot } from '../types'
import beats from './beats.json'
import { DURATION } from '.'

const B = beats
const S = 0.54
/** Soles to hips, then hips to collar. */
const HIPS = 86 * S
const TALL = HIPS + 62 * S
/** How high the jump goes. */
const JUMP = 46
export const BITS = 22

/**
 * The step grows a strip of grass, the winner crouches, leaves the podium with a full turn and lands on it: the step
 * gives, the two at the sides bounce, and the letters arrive with the landing.
 */
export function animate(spot: Spot): Draw {
  const { put, css, show, presence, head, crown, name, others, word } = stageOf(spot, DURATION, TALL)
  // Read from the left, whatever the podium's direction.
  const [su, tail] = spot.words[0].x > spot.words[1].x ? [spot.words[1], spot.words[0]] : spot.words

  return (t) => {
    const k = presence(t)
    const calm = Math.min(1, Math.max(0, k))
    name(k)
    const since = t - B.land
    const hit = knock(since, 9)

    // ── Grass, and two beams that find the winner
    put('turf', 0, 0, 0, calm, calm * (1 - 0.35 * hit))
    show('turf', calm > 0.02 ? 1 : 0)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const sway = side * mix(34, 17, smooth(span(t, B.lights, 0.6))) + 5 * Math.sin(t * 2.6 + i * 2)
      put('beam' + i, 0, 0, sway, 1 + 0.35 * hit, 1)
      show('beam' + i, smooth(span(t, B.lights, 0.3)) * calm * (0.75 + 0.25 * hit))
    }

    // ── Crouch, up with a turn, down with everything
    const down = smooth(span(t, B.crouch, 0.22)) * (1 - span(t, B.jump, 0.07))
    const air = span(t, B.jump, B.land - B.jump)
    const flying = air > 0 && air < 1
    const lift = flying ? JUMP * arc(air) ** 0.85 : 0
    const give = 13 * hit * Math.cos(since * 20) * (since > 0 ? 1 : 0)
    const dip = 15 * down + give
    // Two steps on the spot before the crouch
    const jog = smooth(span(t, 0.1, 0.1)) * (1 - span(t, B.crouch - 0.04, 0.08))
    const step = Math.sin((t - 0.1) * TAU * 3.2)
    const turn = Math.cos(TAU * smooth(span(t, B.jump + 0.05, B.land - B.jump - 0.12)))
    const face = Math.abs(turn) < 0.12 ? 0.12 * Math.sign(turn || 1) : turn
    const bob = 4 * Math.abs(step) * jog
    const y = dip * k - lift - bob
    put('body', 0, -HIPS * k + y, 0, S * calm * face, S * k)
    show('body', Math.min(1, calm * 2))
    const chest = since > 0 ? smooth(span(t, B.land + 0.1, 0.25)) : 0
    const nod = 5 * swing(t - B.nod, 1.6, 2.4)
    head(k, 0, y - 2 * chest, nod - 3 * chest * calm, face, 1 - 0.1 * hit + 0.05 * (flying ? arc(air) : 0))
    // The little crown is late for the jump and late for the landing.
    const loose = flying ? 9 * arc(air) : 10 * swing(since, 2.6, 6)
    crown(k, 0, y - Math.abs(loose), nod + 8 * swing(since, 3, 5) * (since > 0 ? 1 : 0))

    // ── Limbs. Positive turns swing to the left of the screen.
    const up = smooth(span(t, B.jump - 0.04, 0.14)) * (1 - smooth(span(t, B.land - 0.13, 0.13)))
    const pose = back(span(t, B.land - 0.1, 0.18), 1.6) * calm
    const spread = Math.max(pose, 0)
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      const kick = Math.max(0, s * step) * jog
      put('thigh' + side, 0, 0, s * (36 * down + 14 * up + 23 * spread) + s * 12 * kick, 1, 1 - 0.28 * kick)
      put('shin' + side, 0, 0, s * (-52 * down - 26 * up - 13 * spread) - s * 16 * kick)
      const arms = 14 + 26 * down + 128 * up + 27 * spread
      put('arm' + side, 0, 0, s * arms - 16 * step * jog)
      put('fore' + side, 0, 0, s * (-34 * down - 10 * spread - 24 * (1 - Math.min(1, spread + up + down)) + 14 * up))
    }

    // ── The landing reaches everybody
    css('step', `scaleY(${(1 - 0.075 * hit * Math.cos(since * 24) * (since > 0 ? 1 : 0)).toFixed(4)})`)
    others((x, i) => {
      const s = since - 0.05
      const hop = s > 0 ? 24 * Math.abs(Math.sin(s * 9.5)) * Math.exp(-s * 3.6) : 0
      const lean = s > 0 ? Math.sign(x) * 11 * Math.exp(-s * 4) * Math.cos(s * 13 + i) : 0
      return `translateY(${(-hop).toFixed(1)}px) rotate(${lean.toFixed(2)}deg)`
    })
    for (let i = 0; i < 2; i++) {
      const u = span(t, B.land + i * 0.09, 0.5)
      put('ring' + i, 0, 0, 0, 0.4 + 3 * out(u), 0.4 + 2 * out(u))
      show('ring' + i, u > 0 ? (1 - u) * 0.9 : 0)
    }
    for (let i = 0; i < BITS; i++) {
      const s = since - rnd(i + 5) * 0.06
      const a = -Math.PI / 2 + (rnd(i + 50) - 0.5) * 2.5
      const v = 210 + 200 * rnd(i + 90)
      const drag = (1 - Math.exp(-2.4 * Math.max(0, s))) / 2.4
      put('bit' + i, Math.cos(a) * v * drag, -30 + Math.sin(a) * v * drag + 130 * Math.max(0, s) ** 2, s * (200 + 400 * rnd(i)) * (i % 2 ? 1 : -1), Math.cos(s * 9 + i), 1)
      show('bit' + i, s <= 0 ? 0 : 1 - span(s, 0.9, 0.4))
    }

    // ── The letters
    word('su', t, B.su, su.x, su.y, -5, 1.05)
    B.i.forEach((at, i) => word('i' + i, t, at, tail.x - 27 + i * 18, tail.y - i * 2.5, 4, 1.05 + i * 0.05))
  }
}
