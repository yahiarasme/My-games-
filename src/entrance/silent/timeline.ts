import { arc, back, clamp, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '../motion'
import type { Draw } from '../useRun'
import beats from './beats.json'
import { BACK_PUFFS, FRONT_PUFFS, MOTES } from './Stage'

// The recording is made from the same moments.
const { steps: STEPS, light: LIGHT, tap: TAP, seat: SEAT, adjust: ADJUST, home: HOME } = beats
const HEAD = { x: 195, y: 318 }
/** Where the light goes out for good. */
const GONE = 4.56

export function animateSilent(root: HTMLElement): Draw {
  const { put, show, set, css, get, has } = rig(root)
  const fit = Number(get('shades').dataset.size)
  const actor = get('actor')
  const name = get('name')

  /** Everything outside the circle is night. */
  const hole = (k: 'dark' | 'iris', x: number, y: number, r: number, warm: number) => {
    const w = Math.max(0.01, r)
    set(k + 'Hole', 'd', `M-1200 -1200H1600V2100H-1200ZM${x - w} ${y}a${w} ${w} 0 1 0 ${2 * w} 0a${w} ${w} 0 1 0 ${-2 * w} 0Z`)
    put(k + 'Warm', x, y, 0, w / 100)
    put(k + 'Edge', x, y, 0, w / 100)
    show(k + 'Warm', warm)
  }

  return (t, dx, dy, visible) => {
    const lit = t >= LIGHT && !(t > LIGHT + 0.05 && t < LIGHT + 0.09)
    const step = STEPS.reduce((most, at) => Math.max(most, knock(t - at, 10)), 0)
    const scene = t > 0.66 && t < GONE

    // ── 0.00 A searchlight crosses the lobby, finds nothing, goes back for a second look and gives up.
    const seek = span(t, 0.04, 0.58)
    const sx = seek < 0.58 ? mix(-70, 322, smooth(seek / 0.58)) : mix(322, 176, smooth((seek - 0.58) / 0.42))
    const sy = 300 + 128 * Math.sin(seek * 4.4 + 0.3)
    const off = into(span(t, 0.58, 0.08))
    hole('dark', sx, sy, 92 * back(span(t, 0, 0.16)) * (1 - off), 1)
    // Black first. Then the alley, only as much as moonlight allows.
    const moon = smooth(span(t, 1.12, 0.7))
    show('dark', t < 0.66 ? smooth(span(t, 0, 0.4)) * 0.97 : lit ? 0 : 1 - 0.62 * moon)
    show('alley', scene ? 1 : 0)
    show('stage', scene ? 1 : 0)
    show('near', scene || t >= GONE ? 1 : 0)

    // ── The alley: a slow push in, nearer walls moving more than the far one.
    const push = out(span(t, 1.1, 3.4))
    const heavy = 3.5 * step
    put('wall', 195 * (1 - (1 + 0.05 * push)), 400 * -0.05 * push + heavy * 0.4, 0, 1 + 0.05 * push)
    put('sides', 195 * -0.13 * push, 400 * -0.13 * push + heavy, 0, 1 + 0.13 * push)
    put('tail', 0, 0, 0, 1, 1, lit ? 3 * Math.sin(t * 2) : 13 * Math.sin(t * 4.2))
    // The cat watches the steps go by, and then has never seen anything in its life.
    const duck = back(span(t, LIGHT + 0.12, 0.2))
    put('catHead', mix(-4, 6, smooth(span(t, 1.4, 0.4))) + 5 * smooth(span(t, 2.7, 0.2)), -36 + 15 * duck, mix(-8, 12, smooth(span(t, 1.4, 0.4))) + 22 * smooth(span(t, 2.7, 0.2)))
    put('catEyes', 0, 0, 0, 1 + 0.35 * knock(t - LIGHT, 5), t > 2.7 ? 0.12 : 1 + 0.35 * knock(t - LIGHT, 5))
    put('table', 26, 652 + heavy)
    const rattle = Math.max(step, 0.6 * knock(t - LIGHT, 9))
    put('glass', 0, -5 * rattle * Math.abs(Math.sin(t * 58)), 11 * rattle * Math.sin(t * 71))
    put('steam', 2 * Math.sin(t * 3), -3 * Math.sin(t * 2.2), 0, 1, 1, 8 * Math.sin(t * 2.7))

    // ── Light: it comes on with the cut, catches, and hangs a little unsteady.
    const glow = lit ? 0.92 + 0.08 * Math.sin(t * 7) + 0.5 * knock(t - LIGHT, 9) : 0
    const hang = 1.6 * Math.sin((t - LIGHT) * 2.1) + 4 * swing(t - LIGHT, 1.3, 2.4)
    show('beam', Math.min(1, glow))
    get('beam').setAttribute('transform', `rotate(${hang.toFixed(2)} 195 -420)`)
    show('pool', glow * 0.34)
    show('shadow', lit ? 0.62 : 0)
    const cast = back(span(t, LIGHT, 0.34), 1.2)
    put('shadow', 195 + 74 * cast, 370 - 40 * cast, 0, 0.9 + 0.42 * cast, 0.9 + 0.5 * cast, -15 * cast + hang)
    for (let i = 0; i < MOTES; i++) {
      const drift = (rnd(i) + t * (0.03 + 0.03 * rnd(i + 3))) % 1
      const h = 150 + 480 * drift
      put('mote' + i, 195 + (rnd(i + 7) - 0.5) * (90 + h * 0.5) + 9 * Math.sin(t * 1.4 + i), h)
      show('mote' + i, lit ? 0.75 * arc(drift) : 0)
    }

    // ── Smoke: rolls in along the ground, opens around him, closes over him.
    const gather = smooth(span(t, 1.1, 0.6))
    const part = smooth(span(t, 1.72, 0.5))
    const swallow = smooth(span(t, 4.2, 0.3))
    for (let i = 0; i < BACK_PUFFS; i++) {
      const side = i % 2 ? 1 : -1
      const spread = 40 + 34 * i + 30 * part
      put('pb' + i, 195 + side * spread + side * 170 * (1 - gather) + 16 * Math.sin(t * 1.1 + i), 566 + 26 * (i % 3) - 60 * rnd(i) * gather - 12 * step + 9 * Math.sin(t * 1.7 + i * 2),
        side * t * 9 + 20 * i, side * (0.9 + 0.5 * rnd(i + 2)) * (0.5 + 0.5 * gather), 0.8 + 0.4 * rnd(i + 4) + 0.06 * Math.sin(t * 2.3 + i))
      show('pb' + i, gather * 0.95)
    }
    for (let i = 0; i < FRONT_PUFFS; i++) {
      const side = i % 2 ? 1 : -1
      // Crosses in front of him as he walks, then lies low so that nothing covers the name.
      const wide = 24 + 44 * i
      let x = 195 + side * (wide + 95 * part) + 60 * (1 - gather) * side + 22 * Math.sin(t * 0.9 + i)
      let y = mix(500 + 34 * (i % 4), 762 + 14 * (i % 3), part) + 8 * Math.sin(t * 1.5 + i)
      let k = (1.15 + 0.6 * rnd(i + 9)) * (0.5 + 0.5 * gather)
      let turn = side * (t * 13 + 24 * i)
      if (swallow > 0 && t < GONE) {
        const a = i * 2.4
        x = mix(x, HEAD.x + Math.cos(a) * 70, swallow)
        y = mix(y, HEAD.y + 34 + Math.sin(a) * 74, swallow)
        k = mix(k, 1.25, swallow)
        turn += 90 * swallow * side
      }
      // What comes out at the player's place is the same smoke, a handful of it.
      if (t >= GONE) {
        const u = span(t, HOME - 0.06, 0.34)
        const a = i * 2.4
        x = dx + Math.cos(a) * 34 * out(u)
        y = dy + Math.sin(a) * 22 * out(u) - 12 * u
        k = visible && u > 0 && i < 8 ? 0.36 * arc(0.12 + 0.88 * u) : 0
      }
      put('pf' + i, x, y, turn, k * side, k)
      show('pf' + i, t >= GONE ? 1 : gather)
    }

    // ── Him. Three steps from the far end of the alley to the front of the screen.
    const walk = span(t, 1.24, 0.78)
    const near = walk * walk * (3 - 2 * walk)
    const depth = mix(0.5, 1, near ** 1.5) * (1 + 0.035 * swing(t - 2.02, 1.7, 5))
    const stride = t > 1.24 && t < 2.05 ? Math.sin(((t - 1.38) / 0.48) * TAU) * (1 - span(t, 1.95, 0.1)) : 0
    const breath = 1.6 * Math.sin((t - 2) * 2.6)
    const nod = 5 * step * depth + 3 * knock(t - SEAT, 11)
    const hx = HEAD.x + 8 * stride * depth
    const hy = mix(352, HEAD.y, near) + nod + breath * 0.6
    const seen = smooth(span(t, 1.22, 0.3))
    const drown = smooth(span(t, 4.24, 0.3))
    put('boss', HEAD.x + 5 * stride * depth, hy + 63 * depth + 60 * drown, 1.6 * stride, 0.94 * depth, 0.94 * depth * (1 + 0.004 * breath))
    show('boss', seen)
    // The hem is heavier than the shoulders and arrives after them.
    put('coat', 0, 0, 0, 1, 1, 2.6 * Math.sin(((t - 1.48) / 0.48) * TAU) * (t < 2.05 ? 1 : 0) + 2.4 * swing(t - 2.05, 1.1, 2.6))
    show('detail', lit ? 1 : 0)
    show('edge', lit ? 0.35 : 0.9 * seen)
    put('beads', 0, 0, 20 * swing(t - 1.9, 0.95, 0.9) + 7 * Math.sin(t * 2.9))
    put('cane', 0, 3 * step)

    // ── Eyes in the dark: open, one blink, left, right, and back at you.
    const lids = back(span(t, 0.62, 0.12)) * (1 - 0.95 * arc(span(t, 0.82, 0.12))) * (1 - 0.42 * smooth(span(t, 1.24, 0.12)))
    const glance = -1 * smooth(span(t, 0.95, 0.05)) + 2 * smooth(span(t, 1.09, 0.06)) - smooth(span(t, 1.23, 0.05))
    show('eyes', t > 0.62 && t < LIGHT ? 1 : 0)
    put('eyes', 3.5 * glance, 0)
    for (const eye of ['A', 'B']) {
      put('eye' + eye, 0, 0, 0, 1, Math.max(0.03, lids))
      put('pupil' + eye, 5.5 * glance, -1)
    }

    // ── Sunglasses: fall, knock once on the brow, turn over in the air, sit down exactly.
    let gx = 0
    let gy = -330
    let turn = -38
    if (t >= 2.12 && t < TAP) {
      const u = span(t, 2.12, TAP - 2.12)
      gy = mix(-330, -17, u * u)
      turn = mix(-46, -16, u)
    } else if (t >= TAP && t < SEAT) {
      const u = span(t, TAP, SEAT - TAP)
      gx = 9 * arc(u)
      gy = mix(-17, 0, u) - 50 * 4 * u * (1 - u)
      turn = mix(-16, 360, smooth(u))
    } else if (t >= SEAT) {
      gy = 2.6 * knock(t - SEAT, 15) + 0
      turn = 0
    }
    // Peeks over the rim, then pushes them back up: the raised eyebrow of someone wearing sunglasses.
    const peek = smooth(span(t, 3.62, 0.14)) * (1 - back(span(t, ADJUST - 0.07, 0.1), 1.4))
    gy += 7.5 * peek
    turn += 3 * peek
    const press = 0.13 * knock(t - SEAT, 14) + 0.07 * knock(t - ADJUST - 0.03, 14)
    put('shades', gx, gy, turn, fit * (1 + press), fit * (1 - press))
    show('shades', t >= 2.12 ? 1 : 0)
    const sweep = t < 3.4 ? span(t, 2.7, 0.36) : span(t, ADJUST + 0.02, 0.26)
    put('glare', mix(-78, 84, smooth(sweep)), 0)
    show('glare', sweep > 0 && sweep < 1 ? 0.9 : 0)
    const wink = t < 3.4 ? span(t, 2.94, 0.36) : span(t, ADJUST + 0.18, 0.32)
    put('glint', 40, -13, 80 * wink, 0.95 * arc(wink))

    // ── The head: where the player's own avatar, frame and all, is kept.
    actor.toggleAttribute('data-hidden', !lit)
    const tilt = 8 * (smooth(span(t, 3.6, 0.2)) - back(span(t, 4.0, 0.2), 1.2)) + 1.4 * stride
    const recoil = 0.05 * knock(t - TAP, 14) + 0.06 * knock(t - SEAT, 14)
    if (t < GONE) {
      const size = 1.36 * depth
      css('actor', `translate(${hx.toFixed(2)}px,${(hy + 4 * knock(t - TAP, 14)).toFixed(2)}px) rotate(${tilt.toFixed(2)}deg) scale(${(size * (1 + recoil)).toFixed(3)},${(size * (1 - recoil)).toFixed(3)})`)
      show('actor', t < 0.6 ? 0 : 1)
    } else {
      const pop = 0.32 * back(span(t, HOME, 0.2), 1.4)
      css('actor', `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) scale(${Math.max(0.001, pop).toFixed(3)})`)
      show('actor', visible && t >= HOME ? 1 - smooth(span(t, 4.9, 0.09)) : 0)
    }

    // ── One cloud of dust has somewhere to be.
    const cross = span(t, 3.56, 0.66)
    put('dust', mix(-90, 480, cross), 508 - 30 * Math.abs(Math.sin(cross * Math.PI * 3)))
    put('dustRoll', 0, 0, cross * 620)
    show('dust', cross > 0 && cross < 1 ? 1 : 0)

    // ── The name. It does not jump; the light reaches it.
    const leave = smooth(span(t, 4.16, 0.22))
    const read = smooth(span(t, SEAT + 0.08, 0.72))
    name.style.maskPosition = `${(100 * read).toFixed(2)}% 0`
    css('name', `translateY(${(10 * leave).toFixed(2)}px) scale(${(mix(1.09, 1, out(span(t, SEAT + 0.08, 1.1))) * (1 - 0.04 * leave)).toFixed(4)})`)
    show('name', t < SEAT ? 0 : 1 - leave)
    put('rule', 195, 560, 0, back(span(t, SEAT + 0.02, 0.5), 0.8) * (1 - leave), 1)
    const say = smooth(span(t, 3.1, 0.3))
    css('line', `translateY(${(9 * (1 - say) + 7 * leave).toFixed(2)}px)`)
    show('line', say * (1 - leave))
    for (let i = 0; i < 3; i++) show('dot' + i, t > 3.3 + i * 0.14 ? 1 : 0)
    if (has('title')) {
      const tag = smooth(span(t, 3.2, 0.35))
      css('title', `translateY(${(12 * (1 - tag)).toFixed(2)}px)`)
      show('title', tag * (1 - leave))
    }
    const bars = smooth(span(t, 0.62, 0.5)) * (1 - smooth(span(t, 4.6, 0.3)))
    css('barTop', `translateY(${(-101 * (1 - bars)).toFixed(2)}%)`)
    css('barLow', `translateY(${(101 * (1 - bars)).toFixed(2)}%)`)

    // ── 4.20 The light closes on him, and he is not there.
    if (t < GONE + 0.06) {
      const close = span(t, 4.18, GONE - 4.18)
      const r = t < 4.18 ? 0 : mix(760, 118, out(clamp(close / 0.62))) * (1 - into(clamp((close - 0.62) / 0.38)))
      show('iris', t < 4.18 ? 0 : smooth(span(t, 4.18, 0.06)))
      hole('iris', HEAD.x, HEAD.y + 6, r, 0)
    } else {
      // The same light opens again where he already sits.
      const u = span(t, HOME - 0.05, 5 - HOME + 0.02)
      hole('iris', visible ? dx : 195, visible ? dy : 422, 34 * out(clamp(u * 5)) + 1000 * into(u), 1 - u)
      show('iris', 1 - into(span(t, 4.82, 0.17)))
    }
    // All that is left in the dark is the reflection on his glasses, and it knows the way.
    const trip = span(t, 4.44, HOME - 4.44)
    const go = smooth(clamp((trip - 0.3) / 0.7))
    const from = { x: HEAD.x + 42, y: HEAD.y - 14 }
    put('spark', visible ? mix(from.x, dx, go) : from.x, visible ? mix(from.y, dy, go) - 46 * arc(go) : from.y, 240 * trip, trip > 0 && trip < 1 ? 0.95 * out(clamp(trip * 5)) * (visible ? 1 - 0.45 * go : 1 - go) : 0)
  }
}
