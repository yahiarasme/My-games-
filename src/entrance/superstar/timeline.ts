import { arc, back, clamp, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '../motion'
import type { Draw } from '../useRun'
import beats from './beats.json'
import { BULBS, FANS, FILM, FOLDS, GLITTER, PRESS } from './Stage'

const { drop: DROP, floor: FLOOR, bulbs: LIGHTS, open: OPEN, carpet: CARPET, posts: POSTS, cross: CROSS, press: CALL, steps: STEPS, leap: LEAP,
  star: STAR, bow: BOW, shades: SHADES, sign: SIGN, name: NAME, flashes: FLASHES, freeze: FREEZE, resume: RESUME, capture: CAPTURE, stamp: STAMP,
  close: CLOSE, home: HOME } = beats

// The floor is a plane seen from the middle of the room: size 0 is the horizon, size 1 is where the star stands.
const X = 195
const HORIZON = 400
const FRONT = 722
const at = (size: number, across: number) => [X + across * size, HORIZON + (FRONT - HORIZON) * size] as const
const RUG = 118
const LANE = 172
const DEPTH = [0.2, 0.32, 0.5, 0.78, 1.18]
const SIZE = 1.36
/** The curtains leave as soon as they have met: the photograph needs to see where it lands. */
const RAISE = CLOSE + 0.23

const n = (v: number) => v.toFixed(1)
/** Which photographer fires on which flash. */
const SHOOTER = [1, 2, 0, 3, 1, 2, 0]

export function animateSuperstar(root: HTMLElement): Draw {
  const { put, show, set, css, has, get } = rig(root)

  // The tiles never move, so they are drawn once.
  set('tiles', 'd', [0.14, 0.2, 0.29, 0.42, 0.6, 0.86, 1.2, 1.7].map((s) => `M-20 ${n(at(s, 0)[1])}H410`).join('') +
    [-9, -7, -5, -3, 3, 5, 7, 9].map((i) => `M${X} ${HORIZON}L${n(X + i * 130)} ${n(HORIZON + 660)}`).join(''))

  return (t, dx, dy, visible) => {
    // The poster holds its breath: idle motion stops with it, then goes on from the same place.
    const w = t < FREEZE ? t : t < RESUME ? FREEZE : t - (RESUME - FREEZE)
    const frozen = t >= FREEZE && t < RESUME

    // ── Room
    const jolt = (when: number, size: number) => size * knock(t - when, 11) * Math.sin((t - when) * 70)
    const zoom = 1 + 0.045 * (frozen ? 1 : 0) + 0.04 * smooth(span(t, RESUME, 0.3)) * (1 - smooth(span(t, CLOSE - 0.05, 0.2)))
    css('world', `translate(${n(jolt(STAR, 5))}px,${n(jolt(FLOOR, 7) + jolt(STAR, 8) + jolt(NAME, 6))}px) scale(${zoom.toFixed(4)})`)
    show('shade', 0.86 * smooth(span(t, 0, 0.3)) * (1 - smooth(span(t, 5.32, 0.32))))
    show('stage', t < FLOOR || t > CLOSE + 0.3 ? 0 : 1)

    // ── The gilded frame comes down with the curtains and goes up with them.
    const land = back(span(t, DROP, FLOOR - DROP + 0.04), 0.9)
    const lift = into(span(t, RAISE, 0.27))
    put('frame', 0, -960 * (1 - land) - 1500 * lift)
    for (const i of [-1, 0, 1]) put('swag' + i, 0, 0, 0, 1, 1 + 0.16 * swing(t - FLOOR - 0.04 * Math.abs(i), 2.4, 3.4), 6 * swing(t - FLOOR - 0.05 * i, 1.8, 2.4) + 1.6 * Math.sin(w * 2.6 + i))
    put('crest', 0, 0, 0, 1 + 0.12 * knock(t - FLOOR, 8) + 0.08 * knock(t - STAR, 6))
    for (let i = 0; i < BULBS; i++) {
      const lit = t - LIGHTS - i * 0.0115
      const chase = t < 1.1 ? 1 : (Math.floor(w / 0.09) + i) % 4 === 0 ? 0.25 : 1
      show('bulb' + i, lit < 0 ? 0 : chase)
      put('bulb' + i, 0, 0, 0, 1 + 0.8 * knock(lit, 12))
    }

    // ── Curtains: every fold follows the one that is pulled, and its hem follows its top.
    const parted = (when: number) => {
      const u = when < CLOSE - 0.02 ? back(span(when, OPEN, 0.46), 0.5) : 1 - smooth(span(when, CLOSE - 0.02, 0.27))
      return when > OPEN && when < OPEN + 0.12 ? u - 0.05 * arc(span(when, OPEN - 0.04, 0.14)) : u
    }
    const height = (when: number, j: number) => {
      const fall = into(span(when, DROP + 0.012 * j, FLOOR - DROP - 0.03))
      const rise = into(span(when, RAISE + 0.012 * (FOLDS - j), 0.23))
      return mix(-330, 1010, fall) - 1500 * rise
    }
    for (let s = 0; s < 2; s++) {
      const side = (x: number) => (s ? 390 - x : x)
      const edge = (j: number, when: number, belly: number) => {
        // The leading edge moves first; the folds by the wall hardly move at all.
        const u = parted(when - (1 - j / FOLDS) * 0.07)
        const breeze = 3.2 * Math.sin(w * 2.3 + j * 1.3 + s * 2) * belly
        return side(mix(-14 + (212 * j) / FOLDS, -16 + 56 * (j / FOLDS) ** 0.9, u) + breeze)
      }
      const top = -340 - 1500 * into(span(t, RAISE, 0.27))
      for (let i = 0; i < FOLDS; i++) {
        const a = [edge(i, t, 0), edge(i, t - 0.045, 0.6), edge(i, t - 0.1, 1.6)]
        const b = [edge(i + 1, t, 0), edge(i + 1, t - 0.045, 0.6), edge(i + 1, t - 0.1, 1.6)]
        const ya = height(t, i) + 9 * swing(t - FLOOR - i * 0.02, 2.4, 4)
        const yb = height(t, i + 1) + 9 * swing(t - FLOOR - i * 0.02 - 0.02, 2.4, 4)
        const mid = (top + ya) / 2
        const down = `M${n(a[0]!)} ${n(top)}Q${n(a[1]!)} ${n(mid)} ${n(a[2]!)} ${n(ya)}`
        const cx = (a[2]! + b[2]!) / 2
        set(`f${s}-${i}`, 'd', `${down}Q${n(cx)} ${n((ya + yb) / 2 + 30)} ${n(b[2]!)} ${n(yb)}Q${n(b[1]!)} ${n(mid)} ${n(b[0]!)} ${n(top)}Z`)
        const inner = (k: number, u: number) => n(mix(a[k]!, b[k]!, u))
        set(`sh${s}-${i}`, 'd', `M${inner(0, 0.62)} ${n(top)}Q${inner(1, 0.62)} ${n(mid)} ${inner(2, 0.62)} ${n(yb + 8)}L${n(b[2]!)} ${n(yb)}Q${n(b[1]!)} ${n(mid)} ${n(b[0]!)} ${n(top)}Z`)
        set(`hi${s}-${i}`, 'd', `M${inner(0, 0.28)} ${n(top)}Q${inner(1, 0.28)} ${n(mid)} ${inner(2, 0.28)} ${n(ya - 26)}`)
        set(`hi${s}-${i}`, 'stroke-width', n(clamp(Math.abs(b[1]! - a[1]!) / 26) * 5))
        set(`hem${s}-${i}`, 'd', `M${n(a[2]!)} ${n(ya - 20)}Q${n(cx)} ${n((ya + yb) / 2 + 12)} ${n(b[2]!)} ${n(yb - 20)}V${n(yb + 8)}Q${n(cx)} ${n((ya + yb) / 2 + 42)} ${n(a[2]!)} ${n(ya + 8)}Z`)
      }
    }
    if (t < FLOOR - 0.02) return hideCast()

    // ── The premiere
    for (let i = 0; i < 26; i++) show('sky' + i, 0.45 + 0.55 * Math.abs(Math.sin(w * (1.6 + rnd(i)) + i)))
    for (let i = 0; i < 3; i++) put('search' + i, 60 + i * 135, 404, (i - 1) * 16 + 20 * Math.sin(w * 1.5 + i * 2.2), 1, 1)
    const push = out(span(t, OPEN, 0.9))
    put('palace', X, 402, 0, mix(0.86, 1, push), mix(0.86, 1, push))
    show('door', 0.8 + 0.2 * Math.sin(w * 7))
    set('lights', 'opacity', Math.floor(w / 0.12) % 2 ? 1 : 0.55)

    // ── Carpet: a roll that gets smaller as it gives itself away.
    const gone = into(span(t, CLOSE - 0.02, 0.24))
    const front = mix(0.07, 1.62, smooth(span(t, CARPET, 0.44)) ** 1.35) * (1 - gone) + 0.07 * gone
    const rolled = span(t, CARPET, 0.44) * (1 - gone)
    const band = (half: number) => {
      const [lx, ly] = at(0.06, -half)
      const [rx] = at(0.06, half)
      const [nl, ny] = at(front, -half)
      const [nr] = at(front, half)
      return `M${n(lx)} ${n(ly)}L${n(rx)} ${n(ly)}L${n(nr)} ${n(ny)}L${n(nl)} ${n(ny)}Z`
    }
    set('rugEdge', 'd', band(RUG + 13))
    set('rug', 'd', band(RUG))
    set('weave', 'd', [-78, -39, 0, 39, 78].map((c) => `M${n(at(0.06, c)[0])} ${n(at(0.06, c)[1])}L${n(at(front, c)[0])} ${n(at(front, c)[1])}`).join(''))
    const r = 34 * front * (1.15 - rolled)
    const hop = 7 * Math.abs(Math.sin(rolled * 11)) * front
    const [rl, ry] = at(front, -RUG - 13)
    const [rr] = at(front, RUG + 13)
    const cy = ry - r - hop
    set('rollBody', 'd', `M${n(rl)} ${n(cy - r)}H${n(rr)}V${n(cy + r)}H${n(rl)}Z`)
    set('rollShine', 'd', `M${n(rl + 8)} ${n(cy - r * 0.45)}H${n(rr - 8)}`)
    set('rollShine', 'stroke-width', n(r * 0.28))
    put('rollL', rl, cy, rolled * 900, (r / 20) * 0.72, r / 20)
    put('rollR', rr, cy, -rolled * 900, (r / 20) * 0.72, r / 20)
    show('roll', t < CARPET || rolled === 1 || rolled === 0 ? 0 : 1)

    // ── Rope barriers spring up one after another; each rope is caught by the next post.
    for (let s = 0; s < 2; s++) {
      const dir = s ? 1 : -1
      const tops: [number, number, number][] = []
      DEPTH.forEach((d, i) => {
        const born = POSTS[i]! + s * 0.03
        const u = span(t, born, 0.2)
        const k = u ? back(u, 2.6) * (1 - into(span(t, CLOSE - 0.02, 0.18))) : 0
        const [x, y] = at(d, dir * LANE)
        const wob = dir * 13 * swing(t - born - 0.1, 3.2, 6)
        put(`post${s}-${i}`, x, y, wob, d * 1.05, d * 1.05 * k)
        tops.push([x + Math.sin((wob * Math.PI) / 180) * 104 * d, y - 100 * d * 1.05 * k, k])
      })
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = tops[i]!
        const [bx, by, bk] = tops[i + 1]!
        const d = (DEPTH[i]! + DEPTH[i + 1]!) / 2
        const slack = 46 * d * (1 + 0.6 * swing(t - POSTS[i + 1]! - 0.12, 2.6, 4)) + 2 * Math.sin(w * 2 + i)
        const path = `M${n(ax)} ${n(ay)}Q${n((ax + bx) / 2)} ${n((ay + by) / 2 + slack)} ${n(bx)} ${n(by)}`
        for (const [k, width] of [['rope', 15], ['cord', 8]] as const) {
          set(`${k}${s}-${i}`, 'd', path)
          set(`${k}${s}-${i}`, 'stroke-width', n(width * d))
          show(`${k}${s}-${i}`, clamp(bk * 3 - 1))
        }
      }
    }
    const roar = 0.35 + 0.65 * Math.max(knock(t - STAR, 1.4), knock(t - NAME, 1.6), 0.4 * knock(t - CARPET, 1))
    for (let i = 0; i < FANS; i++) {
      const s = i % 2 ? 1 : -1
      const row = Math.floor(i / 2)
      const d = 0.24 + row * 0.12
      const [x, y] = at(d, s * (LANE + 66 + 34 * (row % 2) + 14 * rnd(i)))
      const up = back(span(t, OPEN + 0.12 + rnd(i) * 0.2, 0.34)) * (1 - into(span(t, CLOSE, 0.2)))
      const jump = 15 * Math.abs(Math.sin(w * 7.2 + i * 1.7)) * roar
      put('fan' + i, x, y - (62 + jump) * d + 150 * d * (1 - up), 4 * Math.sin(w * 5 + i), s * d * 1.15, d * 1.15)
      put('wave' + i, 0, 0, 13 * Math.sin(w * 13 + i * 2) * roar)
    }

    // ── House lights: they search, cross, and find the star.
    for (let s = 0; s < 2; s++) {
      const dir = s ? -1 : 1
      const on = span(t, CROSS - 0.2, 0.12) * (1 - span(t, CLOSE - 0.1, 0.12))
      const search = -dir * (34 - 62 * smooth(span(t, CROSS - 0.16, 0.44)))
      const found = -dir * 21
      put('beam' + s, s ? 356 : 34, 60, mix(search, found, back(span(t, STEPS[1]!, 0.44), 1.2)) + 0.9 * Math.sin(w * 2.2 + s))
      show('beam' + s, on * (0.6 + 0.12 * Math.sin(w * 9 + s)) * (t < STAR ? 1 : 0.72))
    }

    // ── The star: three beats of nerve, one jump, then full light.
    const walked = STEPS.reduce((sum, when) => sum + smooth(span(t, when - 0.2, 0.24)), 0) / 3
    const jump = span(t, LEAP, STAR - LEAP)
    const crouch = arc(span(t, LEAP - 0.12, 0.14))
    // Size grows with the inverse of the distance, so the last step is the biggest.
    let size = 1 / mix(1 / 0.17, 1 / 0.6, walked ** 0.8)
    size = mix(size, 1, into(jump))
    const stride = t < LEAP ? Math.sin(clamp((t - (STEPS[0]! - 0.2)) / 0.22) && ((t - (STEPS[0]! - 0.2)) / 0.22) * Math.PI) : 0
    const footfall = STEPS.reduce((v, when) => Math.max(v, knock(t - when, 12)), 0)
    const settle = swing(t - STAR, 2.7, 5.5)
    const splat = t < STAR ? 0 : 0.2 * knock(t - STAR, 13) - 0.07 * swing(t - STAR - 0.08, 3.6, 7)
    // Weight on one leg, then the other: the pose changes with every new picture.
    const pose = t < BOW ? 0 : mix(-1, 1, smooth(span(w, SHADES + 0.1, 0.3))) * (1 - 2 * smooth(span(t, RESUME, 0.2)))
    const turn = 9 * smooth(span(t, SHADES + 0.14, 0.24)) - 20 * smooth(span(t, RESUME, 0.22))
    const [, fy] = at(size, 0)
    const k = SIZE * size
    const y = fy - 173 * k - 230 * arc(jump) * 0.55 + 10 * settle * k + 12 * crouch
    css('actor', `translate(${n(X + 4 * stride * size + 4 * Math.sin(w * 2.1) * (t > STAR ? 1 : 0))}px,${n(y)}px) rotate(${n(2.2 * stride + 2 * Math.sin(w * 3.1) * (t > STAR ? 1 : 0) + 6 * arc(jump))}deg) scale(${(k * (1 + splat + 0.05 * crouch)).toFixed(4)},${(k * (1 - splat - 0.1 * crouch + 0.13 * arc(jump))).toFixed(4)})`)
    show('actor', span(t, STEPS[0]! - 0.24, 0.12) * (t > CAPTURE + 0.5 ? 0 : 1))
    const lit = span(t, STAR - 0.06, 0.1)
    get('actor').style.filter = lit < 1 ? `brightness(${lit.toFixed(2)}) drop-shadow(0 0 3px #ffd35c)` : ''
    css('head', `translateY(${n(-3 * footfall + 2 * Math.sin(w * 6.2) * (t > STAR ? 1 : 0))}px) rotate(${n(turn + 3 * pose - 2 * stride)}deg)`)
    get('head').style.transformOrigin = '50% 88%'
    put('torso', 0, 0, 2 * pose, 1, 1 + 0.02 * Math.sin(w * 6.2))
    for (const s of [-1, 1]) {
      put('leg' + s, 0, 0, t < LEAP ? 0 : s * (-10 * arc(jump) * 2.2) + (s === Math.sign(pose || 1) ? -s * 7 * Math.abs(pose) : 0), 1, t < LEAP ? 1 - 0.2 * clamp(s * stride) : 1)
    }
    // One hand on the hip, one for the crowd; at the last picture they swap.
    const wave = smooth(span(t, STAR + 0.02, 0.2))
    const swap = smooth(span(t, RESUME, 0.22))
    const armR = mix(-10 * stride, mix(-138, -38, swap), wave)
    const armL = mix(-10 * stride, mix(34, 128, swap), wave)
    put('arm1', 0, 0, armR)
    put('fore1', 0, 0, mix(-6, mix(-24 + 22 * Math.sin(w * 15), 82, swap), wave))
    put('arm-1', 0, 0, armL)
    put('fore-1', 0, 0, mix(6, mix(-84, 34, swap), wave))
    put('pool', X, FRONT + 4, 0, mix(0.2, 1, lit) * (1 + 0.05 * Math.sin(w * 5)), mix(0.2, 1, lit))
    show('pool', span(t, STEPS[1]!, 0.3) * (1 - gone))
    put('burst', X, 470, w * 14, 0.4 + 0.75 * out(span(t, STAR - 0.02, 0.24)))
    show('burst', t < STAR - 0.02 ? 0 : (0.34 + 0.5 * knock(t - STAR, 3)) * (1 - gone))

    // ── Wardrobe
    const tie = span(t, BOW - 0.14, 0.14)
    put('bow', 0, 5, 0, tie ? mix(3, 1, into(tie)) * (1 + 0.28 * swing(t - BOW, 4, 7)) : 0, tie ? mix(3, 1, into(tie)) * (1 - 0.2 * swing(t - BOW, 4, 7)) : 0)
    show('bow', clamp(tie * 2))
    const fall = span(t, SHADES - 0.24, 0.24)
    put('shades', 0, -170 * (1 - into(fall)) - 9 * Math.abs(swing(t - SHADES, 2.6, 8)), -28 * (1 - fall) + 6 * swing(t - SHADES, 3, 7), 1 + 0.12 * knock(t - SHADES, 12), 1 - 0.14 * knock(t - SHADES, 12))
    show('shades', fall > 0 ? 1 : 0)
    put('glare', mix(-90, 90, smooth(span(t, SHADES + 0.12, 0.36))) + (t > RESUME ? mix(-180, 0, smooth(span(t, RESUME + 0.05, 0.3))) : 0), 0)
    if (has('title')) {
      css('title', `translate(0px,${n(FRONT - 92 + 2 * settle)}px) rotate(${n(1.5 * Math.sin(w * 3))}deg) scale(${Math.max(0.001, back(span(t, BOW + 0.06, 0.26)) * 1.1).toFixed(3)})`)
      show('title', t > CLOSE ? 0 : 1)
    }

    // ── The sign: dropped on two chains, then the words, then the name.
    const come = into(span(t, SIGN - 0.24, 0.24))
    const leave = into(span(t, CLOSE - 0.04, 0.22))
    const bounce = swing(t - SIGN, 2.6, 5)
    css('sign', `translate(0px,${n(mix(-190, 262, come) + 15 * bounce - 520 * leave)}px) rotate(${n(-5 * (1 - come) + 3.4 * swing(t - SIGN, 1.7, 3) + 0.7 * Math.sin(w * 2.4))}deg)`)
    show('sign', t < SIGN - 0.24 ? 0 : 1)
    put('fanfare', 0, 0, 0, 1, out(span(t, NAME, 0.16)) * (1 + 0.12 * Math.sin(w * 12)))
    put('signStar', 0, 0, 7 * Math.sin(w * 3), 1 + 0.4 * knock(t - NAME, 7))
    for (let i = 0; i < 3; i++) show('run' + i, t < SIGN ? 0 : frozen ? 1 : (Math.floor(w / 0.075) + i) % 3 === 0 ? 1 : 0.12)
    for (let i = 0; i < 2; i++) {
      const u = span(t, SIGN + 0.02 + i * 0.1, 0.13)
      css('word' + i, `translateY(${n(-34 * (1 - into(u)))}px) rotate(${n((i ? 16 : -16) * (1 - u) + 5 * swing(t - SIGN - 0.15 - i * 0.1, 3.4, 6))}deg) scale(${mix(1.9, 1, into(u)).toFixed(3)})`)
      show('word' + i, clamp(u * 3))
    }
    // The red ink lands first and stays a little out of register behind the gold.
    const ink = span(t, NAME - 0.16, 0.12)
    const gold = span(t, NAME - 0.08, 0.1)
    const beat = 0.05 * swing(t - NAME, 3.4, 5)
    css('nameInk', `translate(${n(5 * out(gold))}px,${n(7 * out(gold))}px) scale(${mix(2.6, 1, into(ink)) + beat})`)
    css('nameFill', `translate(0px,${n(-3 * out(gold))}px) scale(${mix(3.2, 1, into(gold)) + beat})`)
    show('nameInk', clamp(ink * 2))
    show('nameFill', clamp(gold * 2))

    // ── Film runs through the sky behind it all.
    for (let i = 0; i < FILM; i++) {
      const u = span(w, 3.16, 1.5) * 900 - i * 46.5
      const px = 440 - u
      const path = (x: number) => 392 + 44 * Math.sin(x / 74 + w * 1.4) - 0.16 * (x - 195)
      put('film' + i, px, path(px), (Math.atan2(path(px + 6) - path(px - 6), 12) * 180) / Math.PI)
      show('film' + i, px > 440 || px < -60 ? 0 : 1 - gone)
    }

    // ── The press: up from behind the ropes, everyone leaning in.
    const stand = [[44, 628, 0.74], [346, 628, 0.74], [26, 716, 0.96], [364, 716, 0.96]] as const
    for (let i = 0; i < PRESS; i++) {
      const [x, y0, sc] = stand[i]!
      const dir = i % 2 ? -1 : 1
      const u = span(t, CALL + (i > 1 ? 0.12 : 0) + (i % 2) * 0.05, 0.32)
      const rise = back(u, 1.5) * (1 - into(span(t, CLOSE - 0.06 + i * 0.02, 0.2)))
      let kick = 0
      let pop = 1
      FLASHES.forEach((when, f) => {
        if (SHOOTER[f] !== i || t < when) return
        kick = knock(t - when, 10)
        pop = span(t, when, 0.17)
      })
      const eager = 5 * Math.sin(w * 4.3 + i * 1.9)
      put('press' + i, x - dir * 170 * (1 - rise), y0 + 130 * (1 - rise) + eager * 0.6, dir * (8 * (1 - rise) + eager * 0.5 - 3 * kick), dir * sc, sc * (1 + 0.03 * eager * 0.2))
      // Cameras come up late and swing past the star before they settle on it.
      put('aim' + i, 4, -8, mix(52, i > 1 ? -23 : -14, back(span(t, CALL + 0.14 + i * 0.05, 0.36), 2)) + 3 * eager * 0.3 - 9 * kick)
      put('nod' + i, 0, 0, -6 + eager * 0.5 + 5 * kick)
      put('kick' + i, -7 * kick, 0, -14 * kick, 1 + 0.2 * kick)
      put('pop' + i, 8, 0, i * 23 + 40 * pop, 0.35 + 0.72 * out(pop))
      show('pop' + i, pop === 1 ? 0 : 1 - into(pop))
    }

    // ── Poster
    show('poster', frozen ? 1 : t >= RESUME ? 1 - span(t, RESUME, 0.1) : 0)
    put('poster', 0, 0, 0, 1)

    // ── The last camera gets the picture.
    const inn = back(span(t, RESUME + 0.02, 0.22), 1.3)
    const recoil = knock(t - CAPTURE, 9)
    const off = into(span(t, CAPTURE + 0.18, 0.24))
    put('big', 288 + 210 * (1 - inn) + 14 * recoil + 240 * off, 664 + 190 * (1 - inn) + 220 * off, 17 - 24 * (1 - inn) + 7 * recoil, 1, 1)
    put('bigKick', -8 * recoil, 0, -10 * recoil, 1 + 0.2 * recoil)
    const shot = span(t, CAPTURE, 0.2)
    put('bigPop', 6, 0, 30 * shot, 0.3 + 0.75 * out(shot))
    show('big', t < RESUME ? 0 : 1 - span(t, CAPTURE + 0.38, 0.05))
    show('bigPop', t < CAPTURE || shot === 1 ? 0 : 1 - into(shot))

    // ── The photograph: out of the camera, into your face, then home.
    const fly = span(t, CAPTURE + 0.05, 0.3)
    const go = smooth(span(t, CLOSE + 0.06, HOME - CLOSE - 0.06))
    const punch = knock(t - STAMP, 11)
    const grown = back(fly, 1.6)
    let px = mix(300, X, smooth(fly))
    let py = mix(560, 430, smooth(fly)) - 70 * arc(fly) + 7 * punch
    let ps = 1.12 * grown * (1 + 0.05 * smooth(span(t, CAPTURE + 0.35, 0.5)))
    let pr = mix(150, -7, out(fly)) + 4 * swing(t - CAPTURE - 0.32, 2, 4) + 5 * swing(t - STAMP, 3, 7)
    if (go > 0) {
      const lean = arc(go)
      px = mix(px, dx, go) + (dx < X ? 70 : -70) * lean
      py = mix(py, dy, go) - 90 * lean
      ps = mix(ps, 0.2, go ** 0.8)
      pr = mix(pr, 720, go)
    }
    css('photo', `translate(${n(px)}px,${n(py)}px) rotate(${n(pr)}deg) scale(${(ps * (1 + 0.06 * punch)).toFixed(4)},${(ps * (1 - 0.06 * punch) * (t < CAPTURE + 0.35 ? Math.max(0.12, Math.abs(Math.cos((1 - fly) * 4.2))) : 1)).toFixed(4)})`)
    show('photo', fly > 0 ? 1 - span(t, HOME - 0.02, 0.07) : 0)
    show('develop', 1 - smooth(span(t, CAPTURE + 0.12, 0.26)))
    const st = span(t, STAMP - 0.12, 0.12)
    put('stamp', 62, 66, mix(-50, 14, into(st)), st ? mix(3.4, 1, into(st)) * (1 + 0.16 * swing(t - STAMP, 4, 8)) : 0)
    show('stamp', clamp(st * 2))

    // ── Gold: behind the jump, under the name, off the stamp.
    for (let i = 0; i < GLITTER; i++) {
      const set1 = i % 3 < 2
      const born = set1 ? STAR : NAME + 0.02
      const age = Math.max(0, w - born)
      // The second volley comes from the two ends of the sign, so that the name stays clear.
      const from = set1 ? 0 : i % 2 ? 158 : -158
      const a = set1 ? (i / GLITTER) * TAU * 3 : -Math.PI / 2 + (rnd(i + 4) - 0.5) * 1.3
      const speed = 380 + 640 * rnd(i + 21)
      const reach = (1 - Math.exp(-4 * age)) / 4
      const gx = X + from + Math.cos(a) * speed * reach + 10 * Math.sin(age * 5 + i)
      const gy = (set1 ? 470 : 230) + Math.sin(a) * speed * reach + 100 * age ** 1.6
      const s = (w < born ? 0 : 1) * (0.7 + 0.6 * rnd(i + 2)) * (1 - span(t, CLOSE - 0.1, 0.2))
      const star = i % 3 !== 2
      put('g' + i, gx, gy, age * (star ? 80 : 240) * (rnd(i) - 0.5) + i * 50, s * (star ? 0.72 + 0.16 * Math.sin(w * 11 + i) : Math.cos(age * 8 + i)), s * (star ? 0.72 : 1))
    }

    // ── What stays: a few stars, and the picture in its place.
    for (let i = 0; i < 16; i++) {
      const ring = i < 8
      const age = t - (ring ? STAMP : HOME)
      const u = clamp(age / (ring ? 0.75 : 0.28))
      const a = i * 2.4
      const far = (ring ? 150 : 48) * (0.5 + 0.6 * rnd(i)) * out(u)
      put('e' + i, (ring ? mix(X + 62, dx, go * 0.6) : dx) + Math.cos(a) * far, (ring ? mix(500, dy, go * 0.6) : dy) + Math.sin(a) * far + 60 * u * u, i * 40 + u * 140, (ring ? 0.8 : 0.42) * (1 - into(u)))
      show('e' + i, age < 0 || u === 1 || (!ring && !visible) ? 0 : 1)
    }
    for (let i = 0; i < 2; i++) {
      const u = span(t, HOME + i * 0.05, 0.22)
      set('ring' + i, 'cx', dx)
      set('ring' + i, 'cy', dy)
      set('ring' + i, 'r', 14 + 42 * out(u))
      show('ring' + i, visible && u > 0 ? 1 - u : 0)
    }
  }

  /** Until the curtains touch the floor nobody is on stage, and nothing has to be computed for them. */
  function hideCast() {
    for (const k of ['actor', 'sign', 'photo', 'poster', 'big', 'beam0', 'beam1', ...(has('title') ? ['title'] : [])]) show(k, 0)
    for (let i = 0; i < PRESS; i++) put('press' + i, -400, 900)
    for (let i = 0; i < GLITTER; i++) put('g' + i, 0, 0, 0, 0)
    for (let i = 0; i < 16; i++) show('e' + i, 0)
    for (let i = 0; i < 2; i++) show('ring' + i, 0)
  }
}
