import { arc, back, into, knock, mix, out, rnd, smooth, span, swing } from '@/entrance/motion'
import { stageOf } from '../stage'
import type { Draw, Spot } from '../types'
import beats from './beats.json'
import { DURATION } from '.'

const B = beats
const S = 0.55
/** Feet to collar. */
const TALL = 150 * S
export const COINS = 9

/**
 * The first step becomes a throne room of its own: cloth over the edge, the throne rising behind the winner, the
 * podium's small crown stepping aside for a real one, and the other two knowing what to do.
 */
export function animate(spot: Spot): Draw {
  const { put, set, show, presence, head, crown, name, others, word } = stageOf(spot, DURATION, TALL)

  return (t) => {
    const k = presence(t)
    const calm = Math.min(1, Math.max(0, k))
    const leave = smooth(span(t, B.leave, 0.3))
    name(k)

    // ── Cloth, halo, throne
    put('cloth', 0, 0, 0, 1, Math.max(0.01, back(span(t, B.cloth, 0.3), 1.6) * (1 - leave)))
    show('cloth', leave < 0.98 ? 1 : 0)
    const rise = back(span(t, B.throne, 0.46), 1.1)
    put('throne', 0, 0, 0, 0.55 * (1 - 0.4 * leave), 0.52 * rise * (1 - leave))
    show('throne', t < B.throne ? 0 : 1 - leave)
    const since = t - B.land
    const hit = knock(since, 9)
    put('halo', 0, -TALL - 40, 0, 0.9 + 0.35 * hit + 0.04 * Math.sin(t * 4))
    show('halo', (0.55 * smooth(span(t, B.throne + 0.2, 0.4)) + 0.45 * hit) * (1 - leave))

    // ── The winner, in full dress. The crown's weight goes through all of it.
    const give = since > 0 ? 7 * hit * Math.cos(since * 21) : 0
    const breath = Math.sin(t * 2.4) * calm
    put('body', 0, 0, 0, S * calm * (1 + 0.004 * give), S * k * (1 - 0.012 * give + 0.006 * breath))
    show('body', Math.min(1, calm * 2))
    const flare = back(span(t, 0.2, 0.4), 2.2)
    put('cape', 0, 0, 2 * Math.sin(t * 2.1) + 5 * swing(t - 0.3, 1.7, 3), mix(0.6, 1, flare) + 0.03 * hit, 1)
    put('torso', 0, 0)
    const proud = smooth(span(t, B.land + 0.25, 0.3)) * calm
    const wave = smooth(span(t, B.wave, 0.22)) * (1 - leave)
    const tilt = -4 * proud + 3 * Math.sin((t - B.wave) * 5) * wave
    const y = give - 0.6 * breath
    head(k, 0, y, tilt, 1 + 0.05 * hit, 1 - 0.09 * hit)

    // One hand rests on the arm of the throne, the other greets the people.
    put('armL', 0, 0, 24)
    put('foreL', 0, 0, -38)
    put('armR', 0, 0, mix(-24, -104, back(wave, 1.2)))
    put('foreR', 0, 0, mix(38, -62 + 15 * Math.sin((t - B.wave) * 11), wave))

    // ── The podium's own crown bows out, the real one comes down
    const off = span(t, B.doff, 0.26)
    const home = smooth(span(t, B.leave + 0.06, 0.24))
    crown(k, 58 * out(off) * (1 - home), y - 26 * arc(off), 200 * off * (1 - home), Math.max(1 - into(off), home))
    const fall = span(t, B.crown, B.land - B.crown)
    const top = -TALL - 33 - 32
    const sit = top + give
    const rock = 6 * swing(since, 2.8, 6)
    const from = top - 74
    const gy = since > 0 ? sit : mix(from, top, fall * fall)
    const size = 0.56 * back(span(t, B.crown, 0.2), 1.8) * (1 - smooth(span(t, B.leave, 0.22)))
    // It turns on its way down, like something shown to a crowd.
    const spin = Math.cos((1 - out(fall)) * Math.PI * 2)
    put('gold', Math.sin((tilt * Math.PI) / 180) * 40, gy, tilt + rock, size * (since > 0 ? 1 + 0.12 * hit : Math.abs(spin) < 0.15 ? 0.15 : spin), size * (1 - 0.16 * hit))
    show('gold', t < B.crown ? 0 : 1)
    set('sheen', 'x', mix(-110, 120, smooth(span(t, B.wave + 0.1, 0.6))))
    for (let i = 0; i < 3; i++) {
      const u = span(t, B.land + 0.12 + i * 0.32, 0.5)
      put('glint' + i, [-30, 26, 2][i]!, top + [-22, -30, -48][i]!, 90 * u, 1.3 * arc(u))
      show('glint' + i, arc(u))
    }

    // ── The other two know what to do
    others((x, i) => {
      const at = B.bow + i * 0.12
      const bow = back(span(t, at, 0.3), 1.5) * (1 - smooth(span(t, B.leave, 0.26)))
      const again = 4 * swing(t - at - 0.8, 1, 1.6)
      return `translate(${(-Math.sign(x) * 5 * bow).toFixed(1)}px,${(9 * bow).toFixed(1)}px) rotate(${(-Math.sign(x) * (24 * bow + again)).toFixed(2)}deg) scale(${(1 - 0.06 * bow).toFixed(3)})`
    })

    // ── A handful of gold, thrown up by the crown's landing. Drawn, never a real balance.
    for (let i = 0; i < COINS; i++) {
      const s = since - i * 0.025
      const vx = (rnd(i + 3) - 0.5) * 230
      const vy = -150 - 130 * rnd(i + 20)
      const flat = Math.cos(s * (9 + 5 * rnd(i)))
      put('coin' + i, vx * Math.max(0, s), top + 26 + vy * Math.max(0, s) + 330 * Math.max(0, s) ** 2, 20 * s, 0.52 * (Math.abs(flat) < 0.12 ? 0.12 : flat), 0.52)
      show('coin' + i, s <= 0 ? 0 : 1 - span(s, 0.85, 0.3))
    }

    const [first, second] = spot.words
    word('w0', t, B.word0, first.x, first.y, first.x > second.x ? 4 : -2, 1.05)
    word('w1', t, B.word1, second.x, second.y, first.x > second.x ? -4 : 2, 1.05)
  }
}
