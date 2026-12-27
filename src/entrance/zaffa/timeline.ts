import { arc, back, clamp, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU, wind } from '../motion'
import type { Draw } from '../useRun'
import beats from './beats.json'
import { BULBS, CONFETTI, isStar, SCALLOPS } from './Stage'

// The recording is made from the same list, so what is seen is what is heard.
const HITS = beats.hits as [at: number, kind: 'dum' | 'tek' | 'ka'][]
const BLOWS = beats.mizmar as [at: number, length: number][]
const FORCE = { dum: 1, tek: 0.62, ka: 0.34 }

/** Strength of the latest blow on the drum, fading. */
const thump = (t: number, only?: 'dum', decay = 11) =>
  HITS.reduce((most, [at, kind]) => (t < at || (only && kind !== only) ? most : Math.max(most, FORCE[kind] * knock(t - at, decay))), 0)

/** How far a hand is above the skin: 0 when it lands, up again between its blows. */
function lift(t: number, hand: 0 | 1) {
  let next = 9
  let last = -9
  HITS.forEach(([at, kind], i) => {
    if ((kind === 'dum' ? 0 : kind === 'tek' ? 1 : i % 2) !== hand) return
    if (at >= t) next = Math.min(next, at)
    else last = at
  })
  // Winds up slowly, comes down fast.
  return Math.min(1, out(clamp((t - last) / 0.2)), into(clamp((next - t) / 0.11)) + clamp((next - t - 0.11) * 9))
}
const blowing = (t: number) => BLOWS.reduce((v, [at, d]) => Math.max(v, arc(span(t, at - 0.03, d + 0.06)) ** 0.5), 0)

const CENTRE = { x: 195, y: 472 }
// The beats the picture is built on.
const OPEN = 1.2
const LEAP = 2.0
const LAND = 2.8
const NAME = 3.2
const SWIRL = 4.6
const HOME = 5.2

export function animateZaffa(root: HTMLElement): Draw {
  const { put, show, set, css, has, get } = rig(root)
  const marquee = get('marquee')

  return (t, dx, dy, visible) => {
    const beat = thump(t)
    const bass = thump(t, 'dum', 7)
    // Two beats to a sway: everything on the street leans to the same music.
    const groove = Math.sin(((t - 0.4) / 0.8) * TAU)
    const leaving = span(t, SWIRL, 0.5)

    /** Everything ends in one whirlpool: each part leaves on its own moment, turning as it goes. */
    const drain = (x: number, y: number, delay = 0) => {
      const u = into(span(t, SWIRL + delay, 0.42))
      const a = Math.atan2(y - CENTRE.y, x - CENTRE.x) + u * 3.6
      const r = Math.hypot(x - CENTRE.x, y - CENTRE.y) * (1 - u) * (1 + 0.35 * arc(u))
      return { x: CENTRE.x + Math.cos(a) * r, y: CENTRE.y + Math.sin(a) * r, k: 1 - u, r: u * 260 }
    }

    // ── Camera: the big blows move the whole street.
    const jolt = (at: number, size: number) => size * knock(t - at, 10) * Math.sin((t - at) * 74)
    css('world', `translate(${(jolt(LAND, 5) + jolt(NAME, 4)).toFixed(2)}px,${(jolt(OPEN, 5) + jolt(LAND, 9) + jolt(NAME, 7) + jolt(3.6, 2)).toFixed(2)}px)`)
    show('shade', 0.7 * smooth(span(t, 0, 0.45)) * (1 - smooth(span(t, 4.85, 0.4))))

    // ── Two strings of lights drop from the corners and light up one by one.
    for (let s = 0; s < 2; s++) {
      const dir = s ? -1 : 1
      const drop = back(span(t, 0.02 + s * 0.07, 0.46), 1.5)
      const sway = swing(t - 0.32 - s * 0.05, 1.25, 1.1) + 0.07 * groove
      const gone = into(span(t, SWIRL + 0.04, 0.36))
      const ax = s ? 660 : -270
      const bx = (s ? 82 : 308) + dir * 30 * sway
      const by = mix(-420, s ? 142 : 108, drop) - 620 * gone
      const ay = 20 - 500 * gone
      const cx = (ax + bx) / 2 + dir * 62 * sway
      const cy = Math.max(ay, by) + 118 + 26 * sway - 6 * bass
      set('wire' + s, 'd', `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`)
      for (let i = 0; i < BULBS; i++) {
        const u = (i + 0.7) / BULBS
        const x = (1 - u) ** 2 * ax + 2 * u * (1 - u) * cx + u * u * bx
        const y = (1 - u) ** 2 * ay + 2 * u * (1 - u) * cy + u * u * by
        put(`l${s}-${i}`, x, y, dir * (-26 * swing(t - 0.36 - i * 0.02, 1.7, 1.5) + 5 * groove), 0.82)
        // Off, then on for good with a flash, then chasing on the beat.
        const lit = t - (0.1 + i * 0.036 + s * 0.02)
        const chase = (Math.floor((t - 0.4) / 0.2) + i) % 3 === 0 ? 1 : 0.62
        const on = lit < 0 ? 0 : t < OPEN ? 1 : chase
        show(`o${s}-${i}`, lit < 0 ? 0 : 0.35 + 0.65 * on)
        show(`g${s}-${i}`, on * (0.62 + 0.38 * bass))
        put(`g${s}-${i}`, 0, 0, 0, 0.8 + 0.9 * knock(lit, 8) + 0.35 * bass * on)
      }
    }

    // ── The street bursts open behind them.
    const open = t < OPEN - 0.02 ? 0 : 0.16 + 7.6 * into(span(t, OPEN - 0.02, 0.46)) + 1.2 * out(span(t, OPEN - 0.02, 0.2))
    const iris = open * (1 - smooth(leaving)) * (leaving === 1 ? 0 : 1)
    const spin = 26 * span(t, OPEN, 0.5) + 150 * leaving * leaving
    put('iris', CENTRE.x, CENTRE.y, spin, iris)
    put('rim', CENTRE.x, CENTRE.y, spin, iris * 1.045 + (iris ? 0.07 : 0))
    put('rim2', CENTRE.x, CENTRE.y, spin, iris * 1.085 + (iris ? 0.13 : 0))
    put('rays', CENTRE.x, CENTRE.y, t * 13)
    put('halo', CENTRE.x, CENTRE.y, 0, 0.75 + 0.3 * bass + 0.65 * knock(t - LAND, 4))
    const settle = out(span(t, OPEN, 0.85))
    put('far', 0, 70 * (1 - settle) + 3 * bass)
    put('nearL', -150 * (1 - back(span(t, OPEN + 0.04, 0.55), 1.2)), 0)
    put('nearR', 150 * (1 - back(span(t, OPEN + 0.1, 0.55), 1.2)), 0)
    put('auntie', 0, -7 * Math.abs(groove), 5 * groove)
    const trill = t > 2.05 && t < 4.6 ? 1 : 0
    put('tongue', 0, 0, 0, trill ? 1 + 0.35 * Math.sin(t * 68) : 0.6, trill ? 0.8 + 0.5 * Math.cos(t * 68) : 0.6)
    put('palm', trill * 2 * Math.sin(t * 68), 0)
    show('trill', trill * (0.55 + 0.45 * Math.sin(t * 34)))
    put('uncle', 0, -9 * bass, -4 * groove)
    const clap = 1 - thump(t, undefined, 9)
    put('clapA', -3, 0, -17 * clap)
    put('clapB', 3, 0, 17 * clap)

    // ── Tent valance: one sheet of cloth, so each panel follows the one before it.
    for (let i = 0; i < SCALLOPS; i++) {
      const late = Math.abs(i - (SCALLOPS - 1) / 2) * 0.018
      const fall = back(span(t, OPEN + 0.06 + late, 0.42), 1.5)
      const up = into(span(t, SWIRL + late, 0.34))
      put('v' + i, 195 + (i - (SCALLOPS - 1) / 2) * 60, mix(-190, 58, fall) - 420 * up, 0, 1,
        1 + 0.1 * swing(t - OPEN - 0.4 - late, 2.2, 3) + 0.035 * bass, 5 * swing(t - OPEN - 0.34 - late, 1.7, 1.8) + 2.2 * Math.sin(t * 3.1 - i * 0.7))
    }

    // ── The procession, back row to front row.
    for (let i = 0; i < 21; i++) {
      const rise = back(span(t, OPEN + 0.1 + rnd(i) * 0.22, 0.4))
      const hop = Math.abs(Math.sin(((t - 0.4) / 0.4 + rnd(i + 5) * 0.4) * Math.PI))
      put('h' + i, 195 + (i - 10) * 43 + 6 * groove, 600 + 14 * (i % 2) + 130 * (1 - rise) - 13 * hop, (i % 2 ? 5 : -5) * groove, 0.92)
    }
    const DANCERS = [[62, 640, 1.06, 'stick'], [-22, 652, 1.02, 'daff'], [105, 628, 0.92, 'clap'], [330, 640, 1.06, 'stick'], [284, 628, 0.92, 'clap'], [412, 652, 1.02, 'daff']] as const
    DANCERS.forEach(([x, y, size, kind], i) => {
      const k = 'm' + i
      const side = i < 3 ? -1 : 1
      const walk = back(span(t, OPEN + 0.16 + (i % 3) * 0.1, 0.5), 1.1)
      const phase = i % 2 ? 1 : -1
      const hop = Math.abs(Math.sin(((t - 0.4) / 0.4) * Math.PI + (i % 3) * 0.5))
      put(k, x + side * 190 * (1 - walk) + phase * 7 * groove, y - 12 * hop, phase * 5 * groove, size, size * (0.96 + 0.06 * hop), phase * 5 * groove)
      put(k + 'H', phase * -2 * groove, -95, phase * -9 * groove)
      if (kind === 'stick') {
        put(k + 'A', 15, -84, phase * 13 * groove)
        put(k + 'S', 0, 0, side * (t * 470 + i * 40))
      } else if (kind === 'clap') {
        const apart = 25 * clap + 3
        put(k + 'A', -14, -84, -apart)
        put(k + 'B', 14, -84, apart)
        put(k + 'V', 0, 0, 0, 1, 1 + 0.12 * Math.sin(t * 9 + i), 14 * Math.sin(t * 7 + i))
      } else {
        put(k + 'A', 0, -84 - 7 * beat, phase * 12 * groove)
        put(k + 'S', 0, 0, 26 * Math.sin(t * 24) * (0.35 + beat), 1 - 0.1 * beat)
      }
    })

    // ── Tabla: leans back, flies in, skids to a stop, then hops down to make room.
    const inL = wind(span(t, 0.34, 0.5))
    const downL = span(t, 1.32, 0.36)
    const drumX = mix(mix(-190, 104, inL), 47, smooth(downL))
    const drumY = mix(470, 636, smooth(downL)) - 74 * arc(downL) - 26 * arc(span(t, 0.42, 0.34))
    const size = mix(1.18, 0.78, smooth(downL)) * (1 + 0.03 * bass)
    const drum = drain(drumX, drumY, 0.02)
    const lean = 20 * (1 - out(span(t, 0.36, 0.42))) - 15 * swing(t - 0.7, 2.3, 4.6) - 9 + 7 * swing(t - 1.66, 2.6, 6) + 5 * groove * span(t, 2, 0.4)
    put('tabla', drum.x, drum.y - 8 * bass, lean - drum.r, size * drum.k)
    const flat = 0.13 * beat - 0.05 * swing(t - 1.68, 3, 6)
    put('drum', 0, 90 * flat, 0, 1 + flat * 0.8, 1 - flat)
    put('skin', 0, -91 + 10 * beat, 0, 1 - 0.05 * beat, 1 - 0.55 * beat)
    const [lastHit] = HITS.reduce((a, b) => (b[0] <= t && FORCE[b[1]] > 0.5 ? b : a), [-9, 'ka'])
    const ring = span(t, lastHit, 0.24)
    put('rings', 0, -96 - 30 * ring, 0, 1 + 0.62 * out(ring), 1 + 0.9 * out(ring))
    show('rings', ring === 1 || t < 0.6 ? 0 : (1 - ring) * 0.95)
    const L = lift(t, 0)
    const R = lift(t, 1)
    put('handL', -12 - 10 * L, -94 - 50 * L, 10 - 32 * L)
    put('handR', 14 + 10 * R, -94 - 46 * R, -10 + 32 * R)

    // ── Mizmar: the answer from the other side.
    const blow = blowing(t)
    const inR = wind(span(t, 0.5, 0.5))
    const downR = span(t, 1.4, 0.36)
    const pipeX = mix(mix(600, 312, inR), 342, smooth(downR))
    const pipeY = mix(560, 664, smooth(downR)) - 84 * arc(downR) - 30 * arc(span(t, 0.58, 0.34))
    const pipe = drain(pipeX, pipeY, 0.08)
    // Drawn along x with the bell on the right; mirrored so that the bell calls up and inwards.
    const tilt = -(118 - 34 * (1 - out(span(t, 0.5, 0.45))) + 12 * swing(t - 0.86, 2.1, 4.2) + 7 * groove * span(t, 1.2, 0.4) + 8 * blow - 10 * smooth(downR))
    const pipeSize = mix(1.06, 0.74, smooth(downR)) * pipe.k
    put('mizmar', pipe.x, pipe.y - 5 * bass, tilt + pipe.r, pipeSize)
    put('pipe', 0, 0, 0, 1 + 0.045 * blow, 1 + 0.1 * blow * (0.8 + 0.2 * Math.sin(t * 60)))
    // Hangs from the pipe, so it falls straight down whatever the pipe does.
    put('pompom', -60, 12, -tilt - pipe.r + 26 * swing(t - 0.9, 1.6, 1.7) + 16 * Math.sin(t * 5.2), 1)
    put('blow', 0, 0, 0, 0.9 + 0.22 * blow)
    show('blow', blow * (0.7 + 0.3 * Math.sin(t * 44)))
    const bell = (tilt * Math.PI) / 180
    for (let i = 0; i < 6; i++) {
      const born = 0.84 + i * 0.13
      const age = t < 1.7 ? t - born : t - (2.02 + i * 0.44)
      const u = clamp(age / 0.95)
      put('note' + i, pipeX + Math.cos(bell) * 130 * pipeSize - 55 * u + 26 * Math.sin(u * 8 + i), pipeY + Math.sin(bell) * 130 * pipeSize - 150 * u - 20 * i * u * 0.4,
        18 * Math.sin(u * 9 + i), 0.72 * back(clamp(u * 5)) * (1 - into(u)) * pipe.k)
      show('note' + i, age < 0 || u === 1 ? 0 : 1)
    }

    // ── Confetti cannons, on the off-beat of the opening bar and again under the name.
    for (let s = 0; s < 2; s++) {
      const dir = s ? -1 : 1
      const pop = back(span(t, OPEN + 0.1, 0.3))
      const away = into(span(t, SWIRL, 0.3))
      const shot = Math.max(knock(t - 1.6, 7), knock(t - NAME, 7))
      const load = arc(span(t, 1.44, 0.16)) + arc(span(t, NAME - 0.16, 0.16))
      put('cannon' + s, s ? 384 : 6, 742 + 170 * (1 - pop) + 200 * away, dir * 24)
      put('barrel' + s, 0, 24 * shot + 8 * load, dir * -5 * shot, 1 + 0.14 * load - 0.08 * shot, 1 - 0.18 * load + 0.16 * shot * Math.cos((t - 1.6) * 30))
      const flash = Math.min(span(t, 1.6, 0.16) || 1, t >= NAME ? span(t, NAME, 0.16) : 1)
      put('blast' + s, 0, -60, 0, flash === 1 ? 0 : 0.5 + 0.8 * out(flash))
    }
    for (let i = 0; i < CONFETTI; i++) {
      const s = i % 2
      const volley = i % 4 < 2 ? 1.6 : NAME
      const age = t - volley - rnd(i) * 0.05
      const a = (0.86 + 0.72 * rnd(i + 11)) * 1.1
      const speed = 640 + 620 * rnd(i + 29)
      // Air drag first, then a slow flutter down.
      const reach = (1 - Math.exp(-3.4 * Math.max(0, age))) / 3.4
      let x = (s ? 384 : 6) + (s ? -1 : 1) * Math.cos(a) * speed * reach + 13 * Math.sin(age * 5 + i)
      let y = 690 - Math.sin(a) * speed * reach * 1.42 + 96 * Math.max(0, age) ** 1.5
      let k = age < 0 ? 0 : 0.95 + 0.5 * rnd(i + 3)
      const swirl = span(t, SWIRL + rnd(i) * 0.08, 0.56)
      if (swirl > 0) {
        const home = smooth(span(t, 4.82, 0.38))
        const angle = Math.atan2(y - CENTRE.y, x - CENTRE.x) + swirl * swirl * 7.5
        const from = Math.min(320, Math.hypot(x - CENTRE.x, y - CENTRE.y))
        const r = mix(from, 22 + 34 * rnd(i + 8), swirl ** 1.7)
        x = mix(CENTRE.x, dx, home) + Math.cos(angle) * r
        y = mix(CENTRE.y, dy, home) + Math.sin(angle) * r
        k *= mix(1, 0.5, swirl)
      }
      // The last beat scatters what is left around the landing.
      const land = span(t, HOME, 0.3)
      if (land > 0) {
        const angle = i * 2.4
        x = dx + Math.cos(angle) * (22 + 74 * rnd(i + 8) * out(land))
        y = dy + Math.sin(angle) * (16 + 60 * rnd(i + 8) * out(land)) + 40 * land * land
        k = 0.5 * (1 - land) * (visible ? 1 : 0)
      }
      const star = isStar(i)
      const flip = star ? 1 : Math.cos(age * (7 + 6 * rnd(i)) + i)
      put('c' + i, x, y, age * (star ? 90 : 210) * (rnd(i) - 0.5) + i * 40, k * flip * (star ? 0.8 : 1), k * (star ? 0.8 : 1))
    }

    // ── The player: thrown up by the street, crowned in the air, caught on the tray.
    const up = span(t, LEAP, 0.42)
    const down = span(t, 2.42, LAND - 2.42)
    const dance = span(t, LAND + 0.5, 0.25) * (1 - span(t, SWIRL - 0.06, 0.1))
    const toss = 34 * Math.max(arc(span(t, 3.62, 0.36)), arc(span(t, 4.02, 0.36))) + 16 * arc(span(t, NAME + 0.02, 0.34))
    const bump = swing(t - LAND, 2.6, 6)
    const side = Math.sin(((t - 3.6) / 0.8) * TAU) * dance
    let x = CENTRE.x + 24 * side
    let y = (t < 2.42 ? mix(930, 330, out(up)) : mix(330, CENTRE.y, into(down))) - toss + 16 * bump
    let turn = t < LAND ? mix(-300, 0, smooth(span(t, LEAP, 0.66))) + 14 * Math.sin(down * Math.PI) : 15 * side - 5 * bump
    let sx = 1.42
    let sy = 1.42
    const stretch = t < 2.42 ? 0.24 * (1 - up) : t < LAND ? 0.16 * into(down) : 0
    const splat = t >= LAND ? 0.34 * knock(t - LAND, 13) - 0.12 * swing(t - LAND - 0.09, 3.4, 7) : 0
    const bounce = dance * 0.07 * Math.cos(((t - 3.6) / 0.4) * TAU)
    sx *= 1 - stretch * 0.6 + splat + bounce
    sy *= 1 + stretch - splat - bounce
    if (t > SWIRL) {
      const u = span(t, 4.74, HOME - 4.74)
      const pull = smooth(span(t, SWIRL, 0.22))
      const go = smooth(u)
      // One tight loop inside the whirlpool, then a long arc to the row.
      x = mix(x, dx, go) + 34 * Math.sin(pull * TAU) * (1 - go) + (dx < 195 ? 60 : -60) * arc(u)
      y = mix(y, dy, go) - 24 * (1 - Math.cos(pull * TAU)) * (1 - go) - 120 * arc(u)
      turn = mix(turn, 0, pull) + 360 * smooth(span(t, SWIRL, HOME - SWIRL))
      sx = mix(mix(1.42, 1.05, pull), 0.32, go) * (1 - 0.18 * arc(u))
      sy = mix(mix(1.42, 1.05, pull), 0.32, go) * (1 + 0.18 * arc(u))
      const hit = 0.4 * knock(t - HOME, 14)
      if (t >= HOME) { sx *= 1 + hit; sy *= 1 - hit }
    }
    // In front of the crowd until the whirl starts, then in front of everything.
    get('actor').style.zIndex = t > SWIRL ? '1' : ''
    css('actor', `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`)
    show('actor', t < LEAP ? 0 : visible ? 1 - span(t, HOME + 0.06, 0.12) : 1)

    // The tarboosh comes down to meet the player at the top of the leap, and is a beat late for every move after.
    const hat = span(t, 2.16, 0.24)
    const seat = 5 * swing(t - 2.4, 3.6, 9) + 9 * arc(span(t, LAND + 0.02, 0.24)) + 0.2 * toss
    put('hat', 60 * (1 - out(hat)), -150 * (1 - into(hat)) - seat, 90 * (1 - hat) - 0.18 * turn * dance)
    show('hat', hat > 0 ? 1 - span(t, 4.9, 0.12) : 0)
    put('tassel', 0, 0, 42 * swing(t - 2.4, 1.7, 1.6) + 40 * swing(t - LAND, 1.9, 2) - 34 * side)

    // ── Tray and hands: they duck, then catch.
    const raise = back(span(t, 2.3, 0.4), 1.4)
    const sink = 30 * knock(t - LAND, 8) * Math.cos((t - LAND) * 13) * (t >= LAND ? 1 : 0)
    const tray = drain(CENTRE.x - 5 * side, 566 + 330 * (1 - raise) + sink - 0.35 * toss - 4 * beat, 0.04)
    const level = -5 * side + tray.r
    put('tray', tray.x, tray.y, level, 0.86 * tray.k)
    put('fringe', 0, 0, 0, 1, 1, 9 * swing(t - LAND, 2, 2.4) + 7 * side)
    for (let i = 0; i < 6; i++) {
      const off = (i - 2.5) * 32
      const drop = 460 * into(span(t, SWIRL + 0.02 * i, 0.3))
      put('arm' + i, CENTRE.x + off - 5 * side, 594 - Math.abs(off) * 0.12 + 330 * (1 - raise) + sink - 0.35 * toss - 4 * beat - 0.09 * off * side + 5 * Math.sin(t * 8 + i * 1.7) + drop, off * 0.09 + 3 * side)
    }
    for (let i = 0; i < 15; i++) {
      const off = i - 7
      const rise = back(span(t, OPEN + 0.2 + rnd(i + 2) * 0.2, 0.42), 1.2)
      const hop = Math.abs(Math.sin(((t - 0.4) / 0.8 + (i % 2) * 0.5) * Math.PI))
      put('near' + i, 195 + off * 74 + 8 * groove, 728 + 9 * (i % 3) + 260 * (1 - rise) - 13 * hop + 420 * into(span(t, SWIRL + rnd(i) * 0.08, 0.32)), (i % 2 ? 4 : -4) * groove)
    }
    const smack = span(t, LAND, 0.26)
    put('smack', CENTRE.x, 540, 0, 0.7 + 0.5 * out(smack))
    show('smack', t < LAND || smack === 1 ? 0 : 1 - into(smack))
    if (has('title')) {
      const pin = back(span(t, LAND + 0.06, 0.3)) * tray.k
      css('title', `translate(${(tray.x - 195).toFixed(2)}px,${(tray.y + 8).toFixed(2)}px) rotate(${level.toFixed(2)}deg) scale(${Math.max(0.001, pin * 1.05).toFixed(3)})`)
    }

    // ── «وسعوا للكبير», then the name on its own lit board.
    const sign = drain(195, 214, 0)
    css('sign', `translate(${(sign.x - 195).toFixed(2)}px,${(sign.y - 7 * bass).toFixed(2)}px) rotate(${(-4 + 1.5 * groove - sign.r * 0.6).toFixed(2)}deg) scale(${Math.max(0.001, sign.k).toFixed(3)})`)
    for (let i = 0; i < 2; i++) {
      const u = span(t, LAND - 0.1 + i * 0.2, 0.12)
      const hit = t - (LAND + 0.02 + i * 0.2)
      const k = mix(2.7, 1, into(u)) * (1 + 0.17 * swing(hit, 4.2, 8))
      css('word' + i, `rotate(${((i ? 13 : -13) * (1 - u) + 4 * swing(hit, 3.4, 6)).toFixed(2)}deg) scale(${(k * (1 + 0.1 * knock(hit, 12))).toFixed(3)},${(k * (1 - 0.16 * knock(hit, 12))).toFixed(3)})`)
      get('word' + i).style.display = 'inline-block'
      show('word' + i, clamp(u * 3))
    }
    // The board falls on its chain, hits the end of it on the beat and rings.
    const fall = into(span(t, NAME - 0.24, 0.24))
    const hung = t - NAME
    const plate = drain(195, mix(-140, 302, fall) + 15 * swing(hung, 3, 5) - 4 * bass, 0.06)
    css('board', `translate(${(plate.x - 195).toFixed(2)}px,${plate.y.toFixed(2)}px) rotate(${(6 * (1 - fall) - 7 * swing(hung, 1.9, 2.6) + 2 * side - plate.r * 0.7).toFixed(2)}deg) scale(${Math.max(0.001, plate.k * (1 + 0.13 * knock(hung, 9))).toFixed(3)},${Math.max(0.001, plate.k * (1 - 0.1 * knock(hung, 12))).toFixed(3)})`)
    show('board', t < NAME - 0.24 ? 0 : 1)
    marquee.style.strokeDashoffset = String(-Math.floor(t / 0.1) * 5.33)

    // ── Landing in the row.
    for (let i = 0; i < 3; i++) {
      const u = span(t, HOME + i * 0.05, 0.24)
      set('ring' + i, 'cx', dx)
      set('ring' + i, 'cy', dy)
      set('ring' + i, 'r', 14 + 44 * out(u))
      show('ring' + i, visible && u > 0 ? 1 - u : 0)
    }
  }
}
