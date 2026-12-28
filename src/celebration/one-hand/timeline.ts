import { arc, back, into, knock, mix, out, smooth, span, swing } from '@/entrance/motion'
import { reach } from '../kit'
import { stageOf } from '../stage'
import type { Draw, Spot } from '../types'
import beats from './beats.json'
import { DURATION } from '.'
import { TURNS } from './props'

const B = beats
const S = 0.54
/** Feet to collar. */
const TALL = 146 * S
const ARM = { upper: 40, fore: 42 }

/**
 * The winner still has the phone in one hand. Then the coat goes, and the room sees where the other hand was: tied down
 * since the first question. One pull, and it says hello.
 */
export function animate(spot: Spot): Draw {
  const { put, set, show, presence, head, crown, name, others, word } = stageOf(spot, DURATION, TALL)

  /** An arm from its shoulder to a point, both in the body's own units from between the feet. */
  const point = (side: 'L' | 'R', x: number, y: number, bend: 1 | -1) => {
    const a = reach(x - (side === 'L' ? -36 : 36), y + 130, ARM, bend)
    put('arm' + side, 0, 0, a.a1)
    put('fore' + side, 0, 0, a.a2)
  }

  return (t) => {
    const k = presence(t)
    const calm = Math.min(1, Math.max(0, k))
    const leave = smooth(span(t, B.leave, 0.28))
    name(k)

    // ── Body: thumbs away, leans into the coat, then into the rope, then stands taller than before
    const typing = smooth(span(t, B.tap, 0.1)) * (1 - span(t, B.toss, 0.08))
    const pull = back(span(t, B.pull, 0.2), 1.6) * (1 - smooth(span(t, B.gasp, 0.24)))
    const strain = smooth(span(t, B.tug, 0.18)) * (1 - span(t, B.free, 0.08))
    const loose = t - B.free
    const proud = smooth(span(t, B.wave - 0.2, 0.25)) * (1 - leave)
    const wiggle = Math.sin((t - B.wave) * 19) * proud
    const lean = 7 * pull - 9 * strain + Math.sin(t * 60) * 1.4 * strain + 6 * swing(loose, 2.2, 5) + 1.5 * wiggle
    const hop = 9 * Math.abs(Math.sin(Math.max(0, loose) * 9)) * Math.exp(-Math.max(0, loose) * 3.4) * calm
    put('body', 0, -hop, lean * calm, S * calm, S * k * (1 - 0.05 * strain + 0.02 * proud))
    show('body', Math.min(1, calm * 2))
    const side = TALL * Math.sin((lean * calm * Math.PI) / 180)
    const nod = -5 * typing + 3 * Math.sin(t * 24) * typing * 0.4
    head(k, side * 1.35, -hop + 3 * strain - 2 * proud, lean * 0.8 + nod + 2.5 * wiggle, 1 + 0.03 * strain, 1 - 0.05 * strain)
    crown(k, side * 1.8, -hop + 3 * strain - 2 * proud - 5 * knock(t - B.gasp, 9), lean + nod + 8 * swing(t - B.bare, 3, 5) + 9 * swing(loose, 3, 5))
    put('legL', 0, 0, 7 * strain + 5 * proud)
    put('legR', 0, 0, -9 * strain - 5 * proud)

    // ── The arm that did all the work
    const off = smooth(span(t, B.toss, 0.18))
    const grab = smooth(span(t, B.pull - 0.14, 0.13))
    const fling = back(span(t, B.pull, 0.2), 1.2)
    const show0 = smooth(span(t, B.gasp + 0.06, 0.16))
    const knot = smooth(span(t, B.tug - 0.14, 0.14))
    const tug = back(span(t, B.tug, B.free - B.tug), 1.4)
    const up = smooth(span(t, B.wave - 0.16, 0.2))
    let x = 20 + 2 * Math.sin(t * 34) * typing
    let y = -104 + 3 * Math.sin(t * 41) * typing
    for (const [u, tx, ty] of [[off, 60, -92], [grab, 2, -122], [fling, 108, -160], [show0, 58, -84], [knot, 24, -92], [tug, 104, -96], [up, 88, -172 + 5 * wiggle]] as const) {
      x = mix(x, tx, u)
      y = mix(y, ty, u)
    }
    point('R', x, y, x < 40 && up === 0 ? -1 : 1)
    const pocket = span(t, B.toss, 0.2)
    put('phone', 0, 46 - 30 * arc(pocket), 300 * pocket, 1 - into(pocket))
    show('phone', pocket < 1 ? 1 : 0)

    // ── The coat: draped, then whipped away
    const gone = span(t, B.pull + 0.04, 0.42)
    const thrown = out(gone)
    put('coat', 190 * thrown, -70 * arc(gone * 0.8) + 40 * into(gone), 95 * thrown, mix(1, 0.55, thrown) * (1 + 0.02 * Math.sin(t * 5)), 1 - 0.25 * thrown, 16 * arc(gone))
    show('coat', 1 - span(gone, 0.55, 0.45))

    // ── The other one: strapped down, straining, free, and stiff from the wait
    const twitch = (1 - span(t, B.free, 0.01)) * span(t, B.bare, 0.05) * Math.sin(t * 38) * (0.4 + strain)
    const out0 = back(span(t, B.free, 0.24), 1.7)
    const high = smooth(span(t, B.wave - 0.1, 0.2))
    if (t < B.free) {
      put('armL', 0, 0, 6 + twitch * 3)
      put('foreL', 0, 0, -62 + twitch * 9)
    } else point('L', mix(mix(-3, -112, out0), -90 - 13 * wiggle, high), mix(mix(-68, -118, out0) + 8 * Math.sin(loose * 40) * Math.exp(-loose * 5), -172 + 4 * Math.abs(wiggle), high), -1)

    // ── The rope: each turn lets go after the one above it, and the whole length cracks like a whip
    for (let i = 0; i < TURNS; i++) {
      const u = span(t, B.free - 0.06 + i * 0.05, 0.12)
      const tight = strain * (1 - u)
      put('rope' + i, 60 * u, 1.5 * Math.sin(t * 50 + i) * tight, -8 * u, 1 - 0.9 * u, 1 + 0.12 * tight)
      show('rope' + i, 1 - u)
    }
    const undone = span(t, B.tug + 0.06, 0.1)
    put('knot', 24 * undone, 0, 40 * undone, 1 - undone)
    show('knot', 1 - undone)
    const whip = t - B.tug - 0.1
    const held = 1 - span(t, B.free + 0.16, 0.05)
    const drop = Math.max(0, t - B.free - 0.16)
    const reachX = mix(x, 118, 1 - held)
    const reachY = mix(y + 4, -100, 1 - held) + 420 * drop * drop
    const slack = Math.max(0, 1 - Math.max(0, loose) * 1.2)
    let d = ''
    for (let i = 0; i <= 14; i++) {
      const u = i / 14
      const taut = t < B.free ? 1 : 0
      const px = mix(reachX, mix(reachX - 66, -40, taut), u)
      const py = mix(reachY, taut ? -98 : reachY + 34, u) + (1 - taut) * 17 * slack * Math.sin(u * 13 - loose * 26) * (0.35 + u)
      d += `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`
    }
    for (const layer of ['A', 'B', 'C']) {
      set('lash' + layer, 'd', d)
      show('lash' + layer, whip < 0 ? 0 : 1 - span(drop, 0.28, 0.12))
    }

    // ── The other two work it out at the same moment
    others((ox, i) => {
      const s = t - B.gasp - i * 0.06
      const jump = s > 0 ? 20 * arc(Math.min(1, s / 0.26)) : 0
      const shake = s > 0.2 && t < B.free + 0.1 ? Math.sin(t * 46) * 2.2 : 0
      // Then the hand comes out, and that is enough for them.
      const faint = back(span(t, B.free + 0.12 + i * 0.1, 0.34), 1.3) * (1 - smooth(span(t, B.leave, 0.26)))
      return `translate(${(shake + Math.sign(ox) * 6 * faint).toFixed(1)}px,${(-jump + 11 * faint).toFixed(1)}px) rotate(${(Math.sign(ox) * 68 * faint).toFixed(2)}deg) scale(${(1 - 0.08 * faint).toFixed(3)})`
    })
    for (let i = 0; i < 2; i++) {
      const o = spot.others[i]
      const s = span(t, B.gasp + i * 0.06, 0.16)
      put('shock' + i, o ? o.x : 0, (o ? o.top : 0) + 16 - 6 * arc(s), 6 * Math.sin(t * 20), 1.15 * back(s, 2.2))
      show('shock' + i, o && Math.abs(o.x) < 130 && s > 0 ? 1 - span(t, B.word0 - 0.16, 0.1) : 0)
    }
    for (let i = 0; i < 3; i++) {
      const u = span(t, B.free + 0.02 + i * 0.05, 0.34)
      put('pop' + i, [-44, -62, -40][i]!, -[74, 48, 30][i]! * S * 1.6 + 6, 120 * u, 1.5 * arc(u))
      show('pop' + i, arc(u))
    }

    const [first, second] = spot.words
    word('w0', t, B.word0, first.x, first.y, first.x > second.x ? 4 : -2, 1.05)
    word('w1', t, B.word1, second.x, second.y, -4)
  }
}
