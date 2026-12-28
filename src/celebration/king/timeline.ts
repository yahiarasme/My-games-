import { arc, back, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '@/entrance/motion'
import type { Draw } from '@/entrance/useRun'
import beats from './beats.json'
import { COINS, SPARKLES } from './props'

const B = beats
const FLOOR = 632
const S = 1.18
/** The crown rests on the head: this far above the floor, in the player's own units. */
const HEAD = 250
const COIN_AT = 3.82
const n = (v: number) => v.toFixed(1)

export function animateKing(root: HTMLElement, reveal?: () => void): Draw {
  const { put, show, css } = rig(root)
  let revealed = false
  const pin = (key: string, x: number, y: number, r = 0, sc = 1) => css(key, `translate(${n(x)}px,${n(y)}px) rotate(${n(r)}deg) scale(${sc.toFixed(3)})`)

  return (t, dx, dy) => {
    // ── The doors swing open on a dark hall that lights up behind them
    const open = smooth(span(t, B.doors, 0.78))
    // The same two leaves close again at the end, and open on the results.
    const shut = into(span(t, B.close, B.cover - B.close))
    const away = smooth(span(t, B.open, B.home - B.open))
    const o = t < B.close ? open : t < B.open ? 1 - shut : away
    put('doorL', 0, 0, 0, 1 - 0.93 * o)
    put('doorR', 390, 0, 0, 1 - 0.93 * o)
    show('dark', 1 - smooth(span(t, B.doors + 0.05, 0.9)))

    // ── The hall dresses itself: carpet, lions, throne
    put('carpet', 0, 560, 0, 1, Math.max(0.001, out(span(t, B.carpet, 0.7))))
    for (const [i, key] of (['lionL', 'lionR'] as const).entries()) {
      const at = B.lions[i]!
      const u = span(t, at, 0.4)
      const sc = t < at ? 0.001 : back(u, 1.5)
      const roar = 0.06 * knock(t - at - 0.3, 8) * Math.sin((t - at) * 40)
      put(key, i ? 332 : 58, FLOOR + 6 + 70 * (1 - out(u)), 0, 0.95 * Math.max(0.001, sc) * (1 + roar), 0.95 * Math.max(0.001, sc) * (1 + roar))
    }
    const rise = span(t, B.throne, 0.7)
    const sinks = smooth(span(t, B.retreat, 0.35))
    put('throne', 195, FLOOR + 6 + 380 * (1 - back(rise, 1.1)) + 400 * sinks, 0, 1.12)
    show('throne', t < B.throne ? 0 : 1)

    // ── The player descends in a purple cape and lands before the throne
    const d = span(t, B.descend, B.land - B.descend)
    const landed = t - B.land
    const manY = FLOOR - 460 * (1 - out(d)) - (landed > 0 ? 14 * knock(landed, 10) * Math.abs(Math.sin(landed * 14)) : 0) + 400 * sinks
    const squash = landed > 0 ? 0.08 * knock(landed, 11) : 0
    css('man', `translate(195px,${n(manY)}px) scale(${(S * (1 + squash)).toFixed(3)},${(S * (1 - squash)).toFixed(3)})`)
    show('man', t < B.descend ? 0 : 1 - span(t, B.retreat + 0.2, 0.15))
    put('cape', 0, 0, 7 * Math.sin(t * 7) * (1 - d) + 3 * swing(landed, 3, 2.2) * (landed > 0 ? 1 : 0), 1 + 0.4 * (1 - d) * (t < B.land ? 1 : 0), 1.25 - 0.35 * out(d) + 0.04 * Math.sin(t * 2.4))
    // Head turns to take in the room, then lifts for the crown
    const nod = t < B.land ? -5 * (1 - d) : 4 * Math.sin((t - B.land) * 1.8) * Math.exp(-(t - B.land) * 0.5)
    css('head', `rotate(${n(nod - 6 * span(t, B.crown, 0.4) * (1 - span(t, B.crownLands, 0.2)))}deg)`)
    // Arms: down, then the royal wave
    const wave = span(t, B.wave, 0.3) * (1 - span(t, B.retreat - 0.1, 0.25))
    put('armL', 0, 0, 12 + 3 * Math.sin(t * 2), 1)
    put('armR', 0, 0, -(12 + 118 * back(wave, 1.2)), 1)
    put('foreL', 0, 0, -8, 1)
    put('foreR', 0, 0, -(8 + 30 * wave) + 28 * wave * Math.sin((t - B.wave) * 9), 1)
    put('torso', 0, 0, 0, 1 + 0.015 * Math.sin(t * 2.6), 1 + 0.015 * Math.sin(t * 2.6))

    // ── The crown: down from above, turning, and the peak of the whole show
    const c = span(t, B.crown, B.crownLands - B.crown)
    const hit = t - B.crownLands
    const flyU = smooth(span(t, B.fly, B.close + 0.2 - B.fly))
    const shakeNow = t > B.crownLands ? 12 * knock(hit, 8) * Math.sin(hit * 80) : 0
    css('world', `translate(${n(shakeNow * 0.5)}px,${n(shakeNow)}px) scale(${(1 + 0.05 * knock(Math.max(0, hit), 9) * (hit > 0 ? 1 : 0)).toFixed(3)})`)
    const headY = manY - HEAD * S + 6 + 4 * Math.sin(t * 2.6)
    const turn = Math.cos(c * TAU * 1.5 + 0.2 * 0) * (c < 1 ? 1 : 0)
    const ground = out(c)
    let cx = 195
    let cy = mix(-160, headY, into(c) * 0.5 + ground * 0.5) - (hit > 0 ? 10 * knock(hit, 12) * Math.abs(Math.sin(hit * 16)) : 0)
    let cs = mix(2.2, 1.28, ground) + (hit > 0 ? 0.1 * knock(hit, 10) : 0)
    if (t >= B.fly) {
      // Off the head, smaller, over to the winner's place on the podium
      const lifted = out(span(t, B.fly, 0.16))
      cx = mix(195, dx, flyU)
      cy = mix(headY, dy - 36, flyU) - 90 * arc(flyU) * 1 - 14 * lifted * (1 - flyU)
      cs = mix(1.28, 0.34, smooth(flyU))
    }
    put('crown', cx, cy, t >= B.fly ? 10 * arc(flyU) : 0, cs, cs)
    put('crownTurn', 0, 0, 0, c < 1 ? Math.max(0.12, Math.abs(turn)) : 1, 1)
    show('crown', t < B.crown ? 0 : t >= B.close + 0.2 ? Math.max(0, 1 - span(t, B.home - 0.08, 0.08)) * (t > B.open ? 1 : 0) : 1)
    root.querySelectorAll<SVGElement>('[data-k="sheen"]').forEach((el) => el.setAttribute('x', n(-90 + ((t * 0.5) % 1) * 220)))

    // ── The moment: rays, sparkles, a burst of light
    const flash = hit > 0 ? knock(hit, 6) : 0
    put('rays', cx, headY - 30, hit * 14, 1 + 0.5 * out(span(t, B.crownLands, 0.5)))
    show('rays', hit < 0 || t >= B.retreat ? 0 : 0.9 * flash)
    for (let i = 0; i < SPARKLES; i++) {
      const a = rnd(i) * TAU
      const r = 40 + 190 * rnd(i + 5) * out(span(t, B.crownLands, 0.7))
      const u = span(t, B.crownLands + rnd(i + 9) * 0.3, 0.9)
      put('spark' + i, 195 + Math.cos(a) * r, headY - 30 + Math.sin(a) * r * 0.8 + 40 * u * u, 0, (0.5 + rnd(i + 3)) * arc(Math.min(1, u * 1.1)) * (1 + 0.3 * Math.sin(t * 20 + i)))
      show('spark' + i, hit < 0 || u >= 1 ? 0 : 1)
    }

    // ── The words, one by one, and the name under them
    const slam = (key: string, at: number, x: number, y: number, r: number) => {
      const u = span(t, at, 0.2)
      const s = t < at ? 0 : mix(2.6, 1, out(u)) + 0.1 * knock(t - at - 0.2, 8) * Math.sin((t - at) * 30)
      put(key, x, y + mix(-50, 0, out(u)), r * (1 - out(u)) * 3 + r, Math.max(0.001, s))
      show(key, t < at ? 0 : Math.min(1, u * 5) * (1 - sinks))
    }
    slam('w0', B.word0, 266, 166, -3)
    slam('w1', B.word1, 102, 166, 3)
    const tag = span(t, B.name, 0.25)
    pin('plaque', 195, mix(800, 688, back(tag, 1.1)), 0, 1)
    show('plaque', t < B.name ? 0 : 1 - sinks)

    // ── Coins for show: they never reach a wallet
    for (let i = 0; i < COINS; i++) {
      const born = COIN_AT + rnd(i + 11) * 0.9
      const s = t - born
      put('coin' + i, 30 + rnd(i + 3) * 330 + 18 * Math.sin(s * 3 + i), -30 + s * (200 + 120 * rnd(i)), (s * 90 * (i % 2 ? 1 : -1)) % 360, 0.9 + 0.5 * rnd(i + 1))
      put('coinSpin' + i, 0, 0, 0, Math.max(0.12, Math.abs(Math.cos(s * 6 + i))))
      show('coin' + i, s < 0 ? 0 : (1 - sinks) * 1)
    }

    // ── The crown goes to the winner's place, the doors close and open on the results
    const covered = t >= B.cover
    show('world', covered ? 0 : 1)
    if (t >= B.cover - 0.06 && !revealed) {
      revealed = true
      reveal?.()
    }
    const p = span(t, B.fly + 0.2, 0.2)
    const settle = Math.max(0, t - B.fly - 0.36)
    pin('chip', dx, dy - 10 * Math.abs(Math.sin(settle * 12)) * Math.exp(-settle * 8) * (settle > 0 ? 1 : 0), 0, mix(0.4, 1, back(p, 1.5)))
    show('chip', t < B.fly + 0.2 ? 0 : t >= B.home - 0.06 ? Math.max(0, (B.home - t) / 0.06) : 1)
  }
}
