import { arc, back, into, knock, mix, out, smooth, span, swing } from '@/entrance/motion'
import { reach } from '../kit'
import { stageOf } from '../stage'
import type { Draw, Spot } from '../types'
import beats from './beats.json'
import { DURATION } from '.'

const B = beats
/** The body's size, and how high its collar is above the step when it sits. */
const S = 0.48
const CHAIR = 0.6
const SEAT = 94 * CHAIR
const TALL = SEAT + 80 * S
const ARM = { upper: 40, fore: 44 }

/**
 * The podium rises, the fanfare starts, and the winner could not care less: a plastic chair on the first step, the
 * paper up, one look at each of the others, and the verdict.
 */
export function animate(spot: Spot): Draw {
  const { put, show, set, presence, head, crown, name, others, word } = stageOf(spot, DURATION, TALL)

  return (t) => {
    const k = presence(t)
    const leave = smooth(span(t, B.leave, 0.3))
    name(k)

    // ── The chair is dragged in, the table lands beside it
    const slid = out(span(t, B.chair, 0.26))
    const sat = t - B.seat
    const give = 0.09 * knock(sat, 10) * Math.cos(sat * 26)
    put('chair', mix(150, 0, slid), 60 * into(leave), 5 * swing(t - B.chair - 0.24, 5, 9), CHAIR * 1.22 * (1 + (sat > 0 ? give : 0)), CHAIR * (1 - (sat > 0 ? give : 0)) * (1 - leave))
    show('chair', t < B.chair ? 0 : 1 - leave)
    const drop = span(t, B.table, 0.16)
    const table = 0.36 * (1 - leave)
    put('table', -56, -90 * (1 - into(drop)), 3 * swing(t - B.table - 0.16, 6, 9), table, table * (1 - 0.1 * knock(t - B.table - 0.16, 14) * (drop === 1 ? 1 : 0)))
    show('table', t < B.table ? 0 : 1 - leave)
    put('tgTea', 0, -40, 15 * swing(t - B.table - 0.16, 4.6, 4), 1)
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.8 + i / 2) % 1
      const x = -54 + i * 5
      const y = -84 - 24 * u
      const w = 4 * Math.sin(t * 4 + i * 2)
      show('steam' + i, t < B.table + 0.3 ? 0 : 0.85 * arc(u) * (1 - leave))
      const d = `M${x} ${y + 12}Q${(x + w).toFixed(1)} ${(y + 6).toFixed(1)} ${(x - w * 0.5).toFixed(1)} ${y.toFixed(1)}`
      set('steam' + i, 'd', d)
    }

    // ── The winner sits, leans back, one leg over the other
    const fall = sat < 0 ? 0 : 5 * knock(sat, 9) * Math.abs(Math.sin(sat * 22))
    const lean = -4 * smooth(span(t, B.cross, 0.3)) * k
    put('body', 0, -TALL * k + fall, lean, S * Math.min(1, k), S * k)
    show('body', Math.min(1, k * 2))
    const cross = back(span(t, B.cross, 0.26), 1.5)
    put('thighL', 0, 0, 0)
    put('shinL', 0, 0, 0)
    put('thighR', 0, 0, -34 * cross)
    put('shinR', 0, 0, 124 * cross + 5 * Math.sin(t * 5) * cross)

    // ── A look at the second place. A look at the third. Nothing.
    const glance = (at: number, until: number) => back(span(t, at, 0.14), 1.3) * (1 - smooth(span(t, until, 0.14)))
    const look = glance(B.right, B.left - 0.1) - glance(B.left, B.centre)
    const nod = t > B.wave ? 5 * swing(t - B.wave, 2.4, 3) : 0
    const tilt = lean + 9 * look + nod
    head(k, 6 * look - lean * 0.6, fall, tilt, 1 - 0.06 * Math.abs(look), 1 + (sat > 0 ? -give : 0))
    crown(k, 11 * look - lean * 1.6, fall, tilt + 7 * swing(sat, 4, 5) * (sat > 0 ? 1 : 0))
    others((x) => {
      // Whoever is looked at shrinks a little.
      const seen = x > 0 ? glance(B.right, B.left - 0.1) : glance(B.left, B.centre)
      const gone = smooth(span(t, B.word1, 0.2)) * (1 - leave)
      const small = Math.max(0, 0.13 * seen, 0.09 * gone)
      return `translateY(${(40 * small).toFixed(1)}px) rotate(${(Math.sin(t * 34) * 2.5 * seen).toFixed(2)}deg) scale(${(1 - small).toFixed(3)})`
    })

    // ── The paper: up, then down to see who is there
    const open = back(span(t, B.paper, 0.22), 1.4)
    const low = smooth(span(t, B.lower, 0.18))
    const page = mix(0.66, 0.46, low)
    const newsY = mix(-TALL - 58, -TALL + 12, low) + 1.5 * Math.sin(t * 7) * (1 - low)
    put('news', 0, newsY + 30 * leave, lean + mix(-2, -7, low), page * (1 - leave), Math.max(0.001, page * open * mix(1, 0.72, low)) * (1 - leave))
    show('news', t < B.paper ? 0 : 1 - leave)

    // ── Hands on the paper; at the end the right one waves the lot of them away
    const flick = smooth(span(t, B.wave, 0.14)) * (1 - leave)
    show('grip1', 1 - Math.min(1, flick * 2))
    const beat = Math.sin((t - B.wave) * 17) * flick
    const hold = (side: 'L' | 'R', sign: 1 | -1) => {
      // In the body's own units, from the shoulder
      const up = span(t, B.paper, 0.18)
      const gx = mix(39, (58 * page) / S, up)
      const gy = mix(82, (newsY + TALL + 58 * page) / S, up)
      let x = sign * gx
      let y = gy
      if (sign > 0) {
        x = mix(x, 80 + 14 * beat, flick)
        y = mix(y, -6 - 10 * Math.abs(beat), flick)
      }
      const arm = reach(x - sign * 40, y - 12, ARM, sign > 0 ? 1 : -1)
      put('arm' + side, 0, 0, arm.a1)
      put('fore' + side, 0, 0, arm.a2)
    }
    hold('L', -1)
    hold('R', 1)

    // ── The verdict
    const [first, second] = spot.words
    word('w0', t, B.word0, first.x, first.y, first.x > second.x ? 5 : -3)
    word('w1', t, B.word1, second.x, second.y, -4)
  }
}
