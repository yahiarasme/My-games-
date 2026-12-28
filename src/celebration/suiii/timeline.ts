import { arc, back, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '@/entrance/motion'
import type { Draw } from '@/entrance/useRun'
import beats from './beats.json'
import { CONFETTI, FIREWORK_BURSTS, SPARKS } from './props'

const B = beats
/** Where the player stands: the grass line, and how big the player is. */
const GROUND = 702
const S = 1.32
/** Hips to soles, in the drawing's own units. */
const LEG = 86
const BURSTS: readonly (readonly [number, number])[] = [[78, 160], [312, 132], [195, 100], [150, 196]]
const WORD = 11
const GRASS = 18

const n = (v: number) => v.toFixed(1)
/** A value that passes through keys [time, value], eased between them. */
function keys(t: number, k: readonly (readonly [number, number])[]) {
  if (t <= k[0]![0]) return k[0]![1]
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i]![0]) {
      const [t0, v0] = k[i - 1]!
      const [t1, v1] = k[i]!
      return mix(v0, v1, smooth((t - t0) / (t1 - t0)))
    }
  }
  return k[k.length - 1]![1]
}

export function animateSuiii(root: HTMLElement, reveal?: () => void): Draw {
  const { put, show, css } = rig(root)
  let revealed = false
  const pin = (key: string, x: number, y: number, r = 0, sc = 1) => css(key, `translate(${n(x)}px,${n(y)}px) rotate(${n(r)}deg) scale(${sc.toFixed(3)})`)

  return (t, dx, dy) => {
    // ── The stadium comes alive: four lights, then the crowd
    let lit = 0
    for (let i = 0; i < 4; i++) {
      const at = B.lights[i]!
      const flick = t < at ? 0 : t < at + 0.12 ? (Math.sin((t - at) * 120) > 0 ? 1 : 0.25) : 1
      lit += flick / 4
      show('cone' + i, 0.5 * flick * (t > B.land ? 0.9 + 0.1 * Math.sin(t * 30 + i) : 1))
      for (let j = 0; j < 8; j++) show(`bulb${i}_${j}`, 0.35 + 0.65 * flick)
    }
    const hush = keys(t, [[B.crouch, 0], [B.crouch + 0.2, 0.55], [B.apex + 0.3, 0.55], [B.land, 0]])
    show('dark', 0.9 * (1 - lit) + 0.32 * hush)
    const cheer = span(t, B.land, 0.25)
    const swell = span(t, B.crowd, 0.8)
    // The crowd bobs in time, goes still in the hush, then leaps all at once.
    for (let r = 0; r < 3; r++) {
      const bob = (1 - hush) * 4 * Math.abs(Math.sin(t * (4.2 + r * 0.6) + r)) * swell
      const leap = cheer * 14 * Math.abs(Math.sin((t - B.land) * 9 + r)) * Math.exp(-(t - B.land) * 0.5)
      const sway = (r + 1) * 4
      put('crowd' + r, 0, 14 * (1 - swell) - bob - leap, 0, 1, 1)
      // arms go up with the landing
      root.querySelectorAll<SVGElement>(`[data-k="crowd${r}"] [data-up]`).forEach((a) => (a.style.opacity = cheer > 0.4 ? '1' : '0'))
      void sway
    }

    // ── The player: runs in, stops, gathers, and goes
    const run = span(t, B.run, B.stop - B.run)
    let x = t < B.run ? -80 : mix(-80, 178, 1 - (1 - run) ** 1.7)
    if (t >= B.stop) x = 178 + 17 * smooth(span(t, B.stop, 0.5))
    const cycle = t * TAU * 3.1
    const running = t >= B.run && t < B.stop
    const lift = (side: number) => (running ? Math.max(0, Math.sin(cycle) * side) : 0)
    let thighL = 0, thighR = 0, shinL = 0, shinR = 0
    let legScaleL = 1 - 0.34 * lift(1)
    let legScaleR = 1 - 0.34 * lift(-1)
    let armL = 0, armR = 0, foreL = 0, foreR = 0
    let sy = 1, sx = 1, rot = 0, headRot = 0, rise = 0, bobY = running ? 6 * Math.abs(Math.sin(cycle)) : 0
    let headScale = 1
    if (running) {
      thighL = 14 * lift(1)
      thighR = -14 * lift(-1)
      armL = 38 + 30 * Math.sin(cycle)
      armR = -(38 - 30 * Math.sin(cycle))
      foreL = -62
      foreR = 62
      rot = 5 * Math.sin(cycle)
      headRot = -3 * Math.sin(cycle)
    }
    // Stop, then gather: knees bend, arms swing back
    const gather = keys(t, [[B.stop, 0], [B.stop + 0.12, 0.4], [B.crouch + 0.14, 1], [B.jump, 1]])
    if (t >= B.stop) {
      const spreadLeg = 16 * gather
      thighL = -spreadLeg
      thighR = spreadLeg
      armL = mix(18, 34, gather)
      armR = -mix(18, 34, gather)
      foreL = mix(-24, 18, gather)
      foreR = mix(24, -18, gather)
      sy = mix(1, 0.78, gather)
      sx = mix(1, 1.1, gather)
      headRot = -4 * gather
      rot = 0
    }
    // The jump: slow at the top, arms up, then wide
    const jump = span(t, B.jump, B.land - B.jump)
    const air = t >= B.jump && t < B.land
    if (air) {
      const h = 150 * Math.sin(Math.PI * jump) ** 0.6
      rise = h
      sy = 1 + 0.14 * Math.sin(Math.PI * Math.min(1, jump * 4)) * (jump < 0.25 ? 1 : 0) - 0.02
      sx = 1 - 0.08 * (jump < 0.25 ? 1 : 0)
      const tt = jump
      armL = keys(tt, [[0, 34], [0.22, 172], [0.5, 112], [0.85, 58], [1, 30]])
      armR = -armL
      foreL = keys(tt, [[0, 18], [0.22, 4], [0.5, -6], [1, 6]])
      foreR = -foreL
      thighL = keys(tt, [[0, -16], [0.2, 4], [0.5, -26], [1, -8]])
      thighR = -thighL
      shinL = keys(tt, [[0, 0], [0.2, -34], [0.5, -10], [1, 0]])
      shinR = -shinL
      legScaleL = legScaleR = keys(tt, [[0, 0.8], [0.2, 0.92], [0.5, 1], [1, 1]])
      headRot = keys(tt, [[0, -4], [0.3, 6], [0.5, 3], [0.9, -3], [1, 0]])
      rot = keys(tt, [[0, 0], [0.5, -6 * 0], [1, 0]])
      // the body turns on its way up and back
      sx *= 1 - 0.28 * arc(span(t, B.apex - 0.22, 0.44))
    }
    // Landing: a hard stop, a squash, then the power pose
    const since = t - B.land
    let power = 0
    if (t >= B.land) {
      power = smooth(span(t, B.land + 0.1, 0.3))
      const squat = knock(since, 11) * (since > 0 ? 1 : 0)
      sy = 1 - 0.24 * squat + 0.06 * power + 0.02 * swing(since - 0.1, 5, 6)
      sx = 1 + 0.16 * squat + 0.03 * power
      thighL = -mix(24, 12, power)
      thighR = -thighL
      armL = mix(46, 24, power)
      armR = -armL
      foreL = mix(-8, -16, power)
      foreR = -foreL
      headRot = -5 * power + 3 * swing(since, 6, 5)
      headScale = 1 + 0.04 * power
    }
    // Hand to the sky, then a kick for the camera
    const sky = span(t, 4.1, 0.34)
    if (t >= 4.1) {
      armR = -mix(24, 168, back(sky, 1.2))
      foreR = -2 * (1 - sky)
      headRot = mix(headRot, 8, sky)
    }
    const kick = span(t, B.kick - 0.12, 0.3)
    if (t > B.kick - 0.14) {
      thighR = 28 * arc(kick) * 1.4
      legScaleR = 1 - 0.1 * arc(kick)
      rot = -5 * arc(kick)
    }
    const breathe = t > B.land + 0.4 ? 0.012 * Math.sin(t * 3.2) : 0
    const hipY = GROUND - rise - LEG * S * sy * (Math.max(legScaleL, legScaleR) > 0.98 ? 1 : 0.96)
    const shake = 14 * knock(since, 7) * Math.sin(since * 76) * (since > 0 ? 1 : 0)
    const punch = 1 + 0.045 * knock(since, 9) * (since > 0 ? 1 : 0)
    css('world', `translate(${n(shake * 0.4)}px,${n(shake)}px) scale(${punch.toFixed(3)})`)
    css('man', `translate(${n(x)}px,${n(hipY - bobY)}px) rotate(${n(rot)}deg) scale(${(S * sx).toFixed(3)},${(S * (sy + breathe)).toFixed(3)})`)
    css('head', `rotate(${n(headRot)}deg) scale(${headScale.toFixed(3)})`)
    put('thighL', 0, 0, thighL, 1, legScaleL)
    put('thighR', 0, 0, thighR, 1, legScaleR)
    put('shinL', 0, 0, shinL)
    put('shinR', 0, 0, shinR)
    put('armL', 0, 0, armL)
    put('armR', 0, 0, armR)
    put('foreL', 0, 0, foreL)
    put('foreR', 0, 0, foreR)
    put('torso', 0, 0, 0, 1 + 0.05 * power, 1 + 0.05 * power)
    // The shadow tells how high the jump is
    put('shadow', x, GROUND + 4, 0, 1 - 0.35 * (rise / 150), 1 - 0.35 * (rise / 150))
    show('shadow', 0.45 * (t < B.run ? 0 : 1))

    // ── Impact: two rings, flying turf
    for (let w = 0; w < 2; w++) {
      const u = span(t, B.land + 0.02 * w, 0.55 + 0.1 * w)
      put('wave' + w, x, GROUND + 6, 0, 24 + 330 * out(u), 3 + 62 * out(u))
      show('wave' + w, t < B.land ? 0 : (1 - u) * (w ? 0.7 : 0.9))
    }
    for (let i = 0; i < GRASS; i++) {
      const s = t - B.land
      const dir = (i / GRASS - 0.5) * 2
      const v = 150 + rnd(i) * 220
      const gx = x + dir * (60 + 190 * s) * (0.6 + rnd(i + 4)) + 0
      const gy = GROUND + 4 - v * s * (1 - s * 1.5) * 1.5 + 220 * s * s * 0
      put('grass' + i, gx, gy, (s * 560 * (i % 2 ? 1 : -1)) % 360, 0.8 + rnd(i + 8))
      show('grass' + i, s < 0 || s > 0.62 ? 0 : 1 - s * 1.4)
    }

    // ── Fireworks, SUIIII, confetti and the board
    for (let b = 0; b < FIREWORK_BURSTS; b++) {
      const at = B.fire[b]!
      const u = span(t, at, 0.9)
      const [fx, fy] = BURSTS[b]!
      for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS) * TAU + b * 0.4
        const reach = (95 + 30 * rnd(i + b)) * out(u)
        put(`fw${b}_${i}`, fx + Math.cos(a) * reach, fy + Math.sin(a) * reach + 70 * u * u, (a * 180) / Math.PI, 1 - 0.3 * u)
        show(`fw${b}_${i}`, t < at ? 0 : Math.min(1, (1 - u) * 2.4))
      }
      put('flash' + b, fx, fy, 0, 1 + 2 * u)
      show('flash' + b, t < at ? 0 : 0.8 * knock(t - at, 14))
    }
    show('word', t < B.word ? 0 : 1)
    pin('word', 195, 176, -2, 1)
    for (let i = 0; i < WORD; i++) {
      const at = B.word + i * 0.055
      const u = span(t, at, 0.2)
      const idle = t > B.word + 0.9 ? 7 * Math.sin(t * 8 - i * 0.7) * span(t, B.word + 0.9, 0.3) : 0
      const sc = t < at ? 0.01 : mix(2.8, 1, out(u)) + 0.14 * knock(t - at - 0.2, 8) * Math.sin((t - at) * 34)
      css('l' + i, `translate(0px,${n(mix(-120, 0, out(u)) + idle)}px) rotate(${n((1 - out(u)) * (i % 2 ? 14 : -14))}deg) scale(${Math.max(0.01, sc).toFixed(3)})`)
      show('l' + i, t < at ? 0 : Math.min(1, u * 6))
    }
    for (let i = 0; i < CONFETTI; i++) {
      const born = B.confetti + rnd(i + 40) * 0.9
      const s = t - born
      const speed = 150 + rnd(i) * 130
      put(`conf${i}`, 20 + rnd(i + 20) * 350 + 26 * Math.sin(s * 3 + i), -20 + s * speed, (s * (160 + 140 * rnd(i + 3))) % 360, 1, 0.3 + Math.abs(Math.sin(s * 8 + i)))
      show(`conf${i}`, s < 0 ? 0 : 1)
    }
    const bd = span(t, B.board, 0.5)
    pin('board', 195, mix(-150, 270, back(bd, 1.4)), 1.5 * swing(t - B.board - 0.5, 2.2, 1.4), 1)
    show('board', t < B.board ? 0 : 1)

    // ── The ball comes for the camera and the screen becomes the results
    const f = span(t, B.kick, B.cover - B.kick)
    const grow = t < B.kick ? 0.5 : 0.5 * Math.exp(f * Math.log(36))
    const bx = mix(150, 195, smooth(f))
    const by = t < B.kick ? GROUND + 16 : mix(GROUND + 16, 430, smooth(f)) - 190 * arc(f) * (1 - f)
    const after = span(t, B.cover + 0.02, B.home - B.cover + 0.1)
    put('ball', bx, by, 0, grow * (1 + 1.2 * after), grow * (1 + 1.2 * after))
    put('ballSpin', 0, 0, 900 * f + 300 * after)
    show('ball', t < B.ball ? 0 : 1 - smooth(after))
    show('world', t >= B.cover ? 0 : 1)
    if (t >= B.cover - 0.06 && !revealed) {
      revealed = true
      reveal?.()
    }

    // ── The winner drops onto the podium
    const c = span(t, B.cover + 0.02, B.home - B.cover - 0.02)
    const settle = Math.max(0, t - B.home + 0.02)
    pin('chip', dx, mix(dy - 300, dy, out(c)) - 10 * Math.abs(Math.sin(settle * 11)) * Math.exp(-settle * 9) * (settle > 0 ? 1 : 0), 0, mix(1.7, 1, out(c)))
    show('chip', t < B.cover + 0.02 ? 0 : 1)
    void into
  }
}
