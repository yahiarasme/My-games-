import { arc, back, clamp, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '../motion'
import type { Draw } from '../useRun'
import beats from './beats.json'
import { BAYS, CLOTHES, CLOUDS, COBBLES, DUST, LOAVES, ORANGES, SPARKS, STREAKS } from './Stage'
import { LEDS } from './props'

// The recording is made from the same list, so what is seen is what is heard.
const HITS = beats.hits as [at: number, kind: 'dum' | 'tek'][]
const HORN = beats.horn as [at: number, length: number][]
const { burst: BURST, bread: BREAD, crates: CRATES, brake: BRAKE, stop: STOP, pop: POP, cap: CAP, plate: PLATE, charge: CHARGE, home: HOME } = beats
const WORDS = beats.words as [number, number]

const thump = (t: number, only?: 'dum', decay = 11) =>
  HITS.reduce((v, [at, kind]) => (t < at || (only && kind !== only) ? v : Math.max(v, (kind === 'dum' ? 1 : 0.55) * knock(t - at, decay))), 0)
const honk = (t: number) => HORN.reduce((v, [at, d]) => Math.max(v, t < at ? 0 : t < at + d ? 1 : knock(t - at - d, 18)), 0)

// ── A small camera for the alley. One unit is half a tuk-tuk; at depth NEAR it is drawn at its own size.
const F = 300
const EYE = 2.54
const HORIZON = 430
const NEAR = 2.7
const WALL = 1.95
const BAY = 2.3
const px = (x: number, z: number) => 195 + (F * x) / z
const py = (y: number, z: number) => HORIZON + (F * (EYE - y)) / z

/** How far the camera has backed away. It stops with the tuk-tuk. */
const travel = (t: number) => {
  const run = clamp((t - BURST) / 0.2)
  const gone = Math.max(0, Math.min(t, BRAKE) - BURST - 0.1)
  const u = span(t, BRAKE, STOP - BRAKE)
  return 7.4 * (gone + 0.05 * run + (STOP - BRAKE) * (u - u * u / 2))
}
const FULL = travel(9)

type Corner = [x: number, y: number, z: number]

export function animateTuktuk(root: HTMLElement): Draw {
  const { put, show, set, css, has, get } = rig(root)
  let drawn = -1

  /** Rebuilds the visible buildings. Nothing to do while the camera rests. */
  function street(moved: number) {
    if (moved === drawn) return
    drawn = moved
    for (let s = 0; s < 2; s++) {
      const dir = s ? 1 : -1
      const quad = (...c: Corner[]) => c.map(([x, y, z], n) => `${n ? 'L' : 'M'}${px(dir * x, z).toFixed(1)} ${py(y, z).toFixed(1)}`).join('') + 'Z'
      for (let i = 0; i < BAYS; i++) {
        const k = `${s}-${i}`
        const far = 16.5 - i * BAY + (s ? 0.9 : 0) - (FULL - moved)
        const a = Math.max(1.05, far - BAY)
        const seen = far > 1.2 && far < 24
        get('bay' + k).style.display = seen ? '' : 'none'
        if (!seen) continue
        // Fractions of the bay, clipped where the wall leaves the picture.
        const z = (u: number) => Math.max(1.05, far - BAY + BAY * u)
        const h = 4.9 + 2.6 * rnd(i * 3 + s * 7)
        const path = (key: string, d: string) => set(key + k, 'd', d)
        const pane = (x: number, u: number, v: number, lo: number, hi: number) => (z(v) - z(u) < 0.02 ? '' : quad([x, lo, z(u)], [x, hi, z(u)], [x, hi, z(v)], [x, lo, z(v)]))
        path('face', quad([WALL, 0, a], [WALL, h, a], [WALL + 4, h, a], [WALL + 4, 0, a]))
        path('wall', pane(WALL, 0, 1, 0, h))
        path('trim', pane(WALL - 0.1, 0, 1, h - 0.14, h + 0.12) + quad([WALL - 0.1, h - 0.14, a], [WALL - 0.1, h + 0.12, a], [WALL + 4, h + 0.12, a], [WALL + 4, h - 0.14, a]))
        path('glass', pane(WALL, 0.2, 0.38, 3.2, 4.1) + pane(WALL, 0.62, 0.8, 3.2, 4.1))
        path('shut', [0.2, 0.62].map((u) => pane(WALL - 0.05, u - 0.1, u, 3.12, 4.16) + pane(WALL - 0.05, u + 0.18, u + 0.28, 3.12, 4.16)).join(''))
        path('shop', pane(WALL, 0.14, 0.86, 0, 1.72))
        path('goods', [0.18, 0.41, 0.64].map((u) => quad([WALL - 0.3, 0, z(u)], [WALL - 0.3, 0.55, z(u)], [WALL, 0.85, z(u)], [WALL, 0.85, z(u + 0.18)], [WALL - 0.3, 0.55, z(u + 0.18)], [WALL - 0.3, 0, z(u + 0.18)])).join(''))
        path('end', quad([WALL, 2.35, z(0.08)], [WALL - 0.62, 1.86, z(0.08)], [WALL, 1.8, z(0.08)]))
        const cloth = (u: number, v: number) => quad([WALL, 2.35, z(u)], [WALL - 0.62, 1.86, z(u)], [WALL - 0.62, 1.66, z(u)], [WALL - 0.62, 1.66, z(v)], [WALL - 0.62, 1.86, z(v)], [WALL, 2.35, z(v)])
        path('awn', cloth(0.08, 0.92))
        path('band', [0, 2, 4].map((n) => cloth(0.08 + n * 0.14, 0.22 + n * 0.14)).join(''))
        path('rail', i % 2 === s ? '' : quad([WALL, 2.75, z(0.12)], [WALL - 0.45, 2.75, z(0.12)], [WALL - 0.45, 3.3, z(0.12)], [WALL, 3.3, z(0.12)]) + pane(WALL - 0.45, 0.12, 0.9, 2.75, 3.3))
      }
    }
    for (let i = 0; i < COBBLES; i++) {
      const z = 1.2 + ((i * 1.1 + moved) % (COBBLES * 1.1))
      const y = py(0, z).toFixed(1)
      const x = (u: number) => px(u + (i % 2) * 0.35, z).toFixed(1)
      set('cob' + i, 'd', `M${x(-1.7)} ${y}H${x(-1.2)}M${x(-0.7)} ${y}H${x(-0.3)}M${x(0.2)} ${y}H${x(0.75)}M${x(1.1)} ${y}H${x(1.4)}`)
      set('cob' + i, 'stroke-width', (9 / z).toFixed(1))
    }
  }

  return (t, dx, dy, visible) => {
    const beat = thump(t)
    const bass = thump(t, 'dum', 7)
    const horn = honk(t)
    const groove = Math.sin(((t - POP) / 0.8) * TAU)
    const playing = span(t, POP, 0.2) * (1 - span(t, CHARGE - 0.2, 0.1))
    const charge = span(t, CHARGE, 0.36)

    // ── Camera
    const jolt = (at: number, size: number, hz = 11) => size * knock(t - at, 9) * Math.sin((t - at) * hz * TAU)
    const rumble = 2.2 * span(t, BURST, 0.2) * (1 - span(t, BRAKE, 0.3)) + 4 * arc(span(t, CHARGE, 0.5))
    css('world', `translate(${(jolt(STOP, 6) + jolt(PLATE, 4) + rumble * Math.sin(t * 83)).toFixed(2)}px,${(jolt(STOP, 11) + jolt(WORDS[0], 5) + jolt(WORDS[1], 5) + jolt(PLATE, 8) + rumble * Math.sin(t * 71)).toFixed(2)}px)`)
    show('shade', 0.62 * smooth(span(t, 0, 0.3)) * (1 - smooth(span(t, 4.46, 0.35))))

    // ── Heard before it is seen: two toots, then the street bursts open.
    for (let i = 0; i < 2; i++) {
      const s = t - HORN[i]![0]
      const k = back(span(t, HORN[i]![0], 0.13), 2.6) * (1 - into(span(t, BURST + i * 0.04, 0.12)))
      put('toot' + i, (i ? 262 : 124) + 5 * Math.sin(s * 70) * knock(s, 6), i ? 372 : 470, (i ? 9 : -11) + 9 * swing(s, 5, 6), k * (i ? 1.18 : 0.94))
      show('toot' + i, s < 0 || k <= 0 ? 0 : 1)
    }
    const iris = t < BURST ? 0 : t > 4.52 ? 0 : 0.5 * out(span(t, BURST, 0.1)) + 9.5 * into(span(t, BURST + 0.03, 0.4))
    put('iris', 195, 422, 14 * span(t, BURST, 0.4), iris)
    put('rim', 195, 422, 14 * span(t, BURST, 0.4), iris * 1.05 + (iris ? 0.06 : 0))
    put('rim2', 195, 422, 14 * span(t, BURST, 0.4), iris * 1.1 + (iris ? 0.12 : 0))
    put('rays', 195, HORIZON, t * 11)

    const moved = travel(t)
    if (iris) street(moved)
    const speed = clamp((t - BURST) * 6) * (1 - span(t, BRAKE, 0.24)) + 1.2 * arc(span(t, CHARGE, 0.44))
    for (let i = 0; i < STREAKS; i++) {
      const u = (rnd(i) + t * (2.1 + rnd(i + 9))) % 1
      const a = (i / STREAKS) * 360 + 8 * rnd(i + 4)
      put('st' + i, 195 + Math.cos((a * Math.PI) / 180) * 260 * u, HORIZON - 20 + Math.sin((a * Math.PI) / 180) * 330 * u, a, speed * (0.35 + u), speed * (0.4 + 1.2 * u))
    }
    show('streaks', 0.85 * clamp(speed))

    // ── Washing across the alley: it whips as the tuk-tuk goes under, then dries in peace.
    for (let n = 0; n < 2; n++) {
      const z = (n ? 9.2 : 3.5) - (FULL - moved)
      const on = z > 0.8
      get('line' + n).style.display = on ? '' : 'none'
      if (!on) continue
      const k = NEAR / z
      const y = py(n ? 6.6 : 6.05, z)
      const wide = (WALL * F) / z
      const gust = clamp((t - BURST) * 4) * (1 - span(t, STOP, 0.3)) + 1.4 * knock(t - STOP, 2.2) + 1.6 * arc(span(t, CHARGE, 0.5))
      const sag = 34 * k + 7 * gust * Math.sin(t * 15 + n)
      set('rope' + n, 'd', `M${195 - wide} ${y}Q195 ${y + sag * 2} ${195 + wide} ${y}`)
      for (let i = 0; i < CLOTHES; i++) {
        const u = (i + 0.5) / CLOTHES
        put(`cl${n}-${i}`, 195 - wide + 2 * wide * u, y + 4 * sag * u * (1 - u), (0.5 - u) * 14 + 4 * Math.sin(t * 2.3 + i), k * 0.86, k * 0.86 * (1 + 0.09 * gust * Math.sin(t * 19 + i * 2)), gust * 17 * Math.sin(t * 13 - i * 0.9) + 3 * Math.sin(t * 2.6 + i))
      }
    }

    // ── The tuk-tuk. It swings from wall to wall on two wheels, brakes with its nose, dances, then charges.
    const near = into(span(t, BURST + 0.02, BRAKE - BURST - 0.02)) * 0.45 + 0.55 * smooth(span(t, BURST + 0.02, STOP - BURST - 0.02))
    const z = mix(17, NEAR / 0.95, near ** 0.42)
    const wind = smooth(span(t, 3.82, 0.24))
    const rush = into(charge)
    const k = (NEAR / z) * (1 - 0.13 * wind) + 6 * rush
    const loose = span(t, BURST, 0.2) * (1 - span(t, BRAKE - 0.02, 0.2))
    const lane = loose * 0.62 * Math.sin((t - 0.62) * 7.4) + 0.1 * swing(t - STOP, 2, 4)
    const wheelie = loose * 15 * Math.cos((t - 0.62) * 7.4)
    // Every drum hit lifts one side.
    const bounce = playing * (9 * bass + 3 * beat)
    const hop = 30 * arc(span(t, STOP + 0.03, 0.2)) + 20 * arc(span(t, WORDS[1] + 0.02, 0.18)) + bounce * 1.3
    const dive = arc(span(t, BRAKE, 0.42))
    const squash = 0.17 * knock(t - STOP, 11) - 0.09 * swing(t - STOP - 0.08, 3.4, 5) + 0.13 * knock(t - POP - 0.02, 12) + 0.05 * bass * playing + 0.1 * wind * (1 - rush) + 0.09 * dive
    const rot = wheelie + playing * 3.6 * groove + 5 * swing(t - STOP - 0.05, 2.6, 5) + 1.6 * wind * Math.sin(t * 95) * (1 - rush)
    const sx = k * (1 + squash * 0.7)
    const sy = k * (1 - squash)
    // The wheel on the ground is the pivot.
    const pivot = clamp(Math.abs(rot) / 5) * Math.sign(rot) * 99
    const ground = mix(py(0, z), HORIZON + (F * EYE * k) / NEAR, clamp(charge * 4)) - 60 * rush - 34 * wind * (1 - rush)
    const turn = (rot * Math.PI) / 180
    const cos = Math.cos(turn)
    const sin = Math.sin(turn)
    const ox = px(lane, z) + pivot * k - pivot * sx * cos
    const oy = ground - hop * k - pivot * sx * sin
    const at = (x: number, y: number) => ({ x: ox + x * sx * cos - y * sy * sin, y: oy + x * sx * sin + y * sy * cos })
    const gone = t < BURST || t > 4.5
    get('car').style.display = get('carBack').style.display = gone ? 'none' : ''
    put('car', ox, oy, rot, sx, sy)
    put('carBack', ox, oy, rot, sx, sy)
    put('shadow', 0, hop * 0.8, -rot, 1 - hop * 0.004, 1)
    for (const s of [-1, 1]) {
      const kick = Math.max(0, s * Math.sign(-rot)) * Math.min(12, Math.abs(rot))
      put('wheel' + s, 0, bounce * 0.9 + kick * 0.6, s * -4 * dive)
      set('tread' + s, 'stroke-dashoffset', (-(moved * 60 + rush * 300 + wind * t * 900) % 14).toFixed(1))
      put('mirror' + s, 0, 0, s * (7 * Math.sin(t * 47) * (loose + wind) + 9 * swing(t - STOP, 4, 5) + 5 * beat * playing))
      put('pen' + s, 0, 0, -rot * 0.7 + s * 4 + 24 * swing(t - STOP - 0.02, 2.4, 2.6) - 7 * groove * playing)
      put('flag' + s, 0, 0, 8 * Math.sin(t * 21 + s), 1 - 0.14 * Math.sin(t * 24 + s), 1, 13 * Math.sin(t * 20 + s))
      put('speaker' + s, 0, 0, s * 4 * beat * playing, 1 + 0.11 * beat * playing, 1 + 0.17 * bass * playing - 0.07 * beat * playing)
      put('cone' + s, 0, 0, 0, 1 + 0.42 * beat * playing)
      put('lamp' + s, 0, 0, 0, 0.75 + 0.6 * horn)
      show('lamp' + s, Math.max(0.2, horn))
      // Angry on the way in, pleased with itself while it dances, angry again before it goes.
      const calm = smooth(span(t, STOP + 0.15, 0.2)) * (1 - smooth(span(t, 3.78, 0.16)))
      put('brow' + s, 0, -9 * calm - 5 * beat * calm + 4 * wind, s * (13 * (1 - calm) - 34 * calm))
      const blink = 1 - 0.92 * arc(span(t, STOP + 0.02, 0.16)) - 0.9 * arc(span(t, 3.3, 0.13)) - 0.45 * wind
      put('eye' + s, 5 * Math.sin((t - POP) * 3.9) * calm, 5 * dive, 0, 1 + 0.14 * horn, blink * (1 + 0.14 * horn))
    }
    put('wheel0', 0, bounce * 0.9)
    set('tread0', 'stroke-dashoffset', (-(moved * 60 + rush * 300 + wind * t * 900) % 14).toFixed(1))
    put('bead', 0, 0, -rot * 1.5 + 34 * swing(t - STOP, 1.9, 1.5) - 20 * dive + 9 * groove * playing)
    put('fringe', 0, 0, 0, 1, 1 + 0.12 * Math.sin(t * 31) * clamp(loose + wind + beat), 7 * Math.sin(t * 17) * clamp(loose + 0.25))
    put('mouth', 0, 0, 0, 1 + 0.2 * horn, 0.72 + 0.65 * horn + 0.3 * beat * playing)
    for (let i = 0; i < LEDS; i++) show('led' + i, t < STOP ? (Math.floor(t / 0.09) + i) % 3 ? 0.15 : 1 : (Math.floor((t - POP) / 0.1) + Math.abs(i - 4)) % 3 ? 0.18 + 0.5 * bass : 1)

    // ── The alley gets out of the way. Everyone is a moment late, and everyone comes back to look.
    const person = (key: string, x: number, zed: number, from: number, dir: number, size = 1) => {
      const depth = zed - (FULL - moved)
      const on = depth > 0.95
      get(key).style.display = on ? '' : 'none'
      const jump = span(t, from, 0.38)
      const away = out(jump)
      const s = (NEAR / Math.max(0.95, depth)) * size
      const up = 46 * arc(jump) + 13 * Math.abs(Math.sin(((t - POP) / 0.4) * Math.PI)) * playing + 32 * arc(span(t, CHARGE + 0.02, 0.4))
      const wx = px(x - dir * 0.95 * (1 - away), Math.max(0.95, depth))
      put(key, wx, py(0, Math.max(0.95, depth)) - up * s, dir * 19 * arc(jump) + 4 * groove * playing * dir, s * (1 + 0.1 * knock(t - from - 0.38, 10)) * (t > from + 0.38 || jump === 0 ? 1 : 0.94), s * (jump > 0 && jump < 1 ? 1.08 : 1 - 0.1 * knock(t - from - 0.38, 10)))
      const alarm = t < POP ? 1 : 0
      put(key + 'M', 0, 0, 0, 0.75 + 0.35 * Math.max(alarm, beat), 0.5 + 0.7 * Math.max(alarm, beat))
      put(key + 'H', 0, 0, dir * -8 * arc(jump) + 6 * groove * playing)
      put(key + 'E', clamp((t - from) * 5) * -dir * 2.6, t > POP ? -1.6 : 1)
      return { x: wx, y: py(0, Math.max(0.95, depth)) - up * s, s, jump, on }
    }
    const wave = (key: string, a: number, b: number) => {
      put(key + 'A', 0, 0, a)
      put(key + 'B', 0, 0, b)
    }
    const flap = 24 * Math.sin(t * 30)
    const clap = 24 * (1 - thump(t, undefined, 8))
    person('auntie', -1.62, 5.1, 0.92, -1)
    wave('auntie', t < POP ? -20 + flap : 20 - clap, t < POP ? 20 - flap : -20 + clap)
    person('uncle', 1.66, 4.7, 1.12, 1)
    wave('uncle', t < POP ? -30 - flap : 150, t < POP ? 26 + flap : 4 + 26 * Math.sin(t * 12) * playing)
    person('boy', 1.58, 3.35, CRATES + 0.02, 1, 0.74)
    wave('boy', -14 - 22 * Math.sin(t * 16), 14 + 22 * Math.sin(t * 16 + 1))
    const baker = person('baker', -1.5, 3.1, BREAD, -1, 0.86)
    const catching = span(t, 1.5, 0.5)
    wave('baker', mix(8, -24, arc(baker.jump)) + (1 - catching) * flap * clamp((t - BREAD) * 6), mix(-8, 24, arc(baker.jump)) - (1 - catching) * flap * clamp((t - BREAD) * 6))

    // The rack goes up without its owner and comes down where it belongs, loaves after it.
    const toss = span(t, BREAD + 0.02, 0.98)
    const rackX = baker.x + 40 * arc(toss) * baker.s
    const rackY = baker.y - 196 * baker.s - 250 * arc(toss) * baker.s
    put('rack', rackX, rackY, 22 * Math.sin(toss * TAU) * (1 - toss) + 5 * groove * playing + 12 * swing(t - 2.02, 3, 6), baker.s)
    get('rack').style.display = baker.on ? '' : 'none'
    for (let i = 0; i < LOAVES; i++) {
      const u = span(t, BREAD + 0.03 + i * 0.012, 0.98 + i * 0.035)
      const seat = (i < 5 ? (i - 2) * 25 : (i - 6) * 25) * baker.s
      const stack = (i < 5 ? -20 : -40) * baker.s
      const wide = (rnd(i + 2) - 0.42) * 420 * arc(u)
      put('loaf' + i, rackX + seat + wide, rackY + stack - (120 + 190 * rnd(i)) * arc(u) * baker.s - 5 * beat * playing * (i % 3), u * 720 * (i % 2 ? 1 : -1) * (u < 1 ? 1 : 0), baker.s * (0.95 + 1.5 * arc(u) * rnd(i + 5)))
      show('loaf' + i, baker.on && iris > 3 && !gone ? 1 : 0)
    }

    // Oranges: hit on the right side, straight at whoever is watching.
    const cz = Math.max(0.95, 3.25 - (FULL - moved))
    const cs = (NEAR / cz) * 0.98
    const smash = t - CRATES
    const blown = out(clamp(smash / 0.5))
    get('crates').style.display = 3.25 - (FULL - moved) > 0.95 ? '' : 'none'
    put('crates', px(0.98 + 0.62 * blown, cz), py(0, cz) - 40 * arc(clamp(smash / 0.4)) * cs, 16 * arc(clamp(smash / 0.45)), cs)
    put('crateTop', 74 * blown, -46 * (1 - into(clamp(smash / 0.5))) - 110 * arc(clamp(smash / 0.5)), 96 * blown)
    for (let i = 0; i < ORANGES; i++) {
      const pile = smash < 0
      // A few roll to a stop in front of us.
      const stays = i % 5 === 4
      const x0 = px(0.98, cz) + ((i % 5) - 2) * 19 * cs
      const y0 = py(0, cz) - (98 + 20 * Math.floor(i / 5)) * cs
      const u = Math.max(0, smash) / (0.75 + 0.35 * rnd(i))
      const grow = pile ? cs * 0.95 : cs * 0.95 + (i % 3 ? 1.1 : 3.4) * u * u
      if (stays && !pile) {
        const roll = out(clamp(smash / 1.3))
        const down = [748, 792, 768][(i - 4) / 5]!
        const drop = clamp(smash / 0.55)
        put('or' + i, mix(x0, [92, 214, 318][(i - 4) / 5]!, roll), mix(y0, down, into(drop)) - 150 * arc(drop) - 34 * arc(span(smash, 0.55, 0.3)) - 9 * bass * playing, -640 * roll, mix(cs * 0.95, 1.5, drop))
      } else put('or' + i, x0 + (rnd(i + 3) - 0.68) * 560 * u, y0 - (260 + 240 * rnd(i + 6)) * u + 760 * u * u, 500 * u * (rnd(i) - 0.5), grow)
      show('or' + i, (u > 1.45 && !stays) || gone || iris < 3 || cz <= 0.95 ? 0 : 1)
    }

    // The hen crosses last, of course, and keeps the roof.
    const leap = span(t, 1.36, 0.64)
    const roof = at(-78, -346)
    const flee = span(t, CHARGE - 0.02, 0.5)
    const hx = flee > 0 ? roof.x - 210 * flee * flee : mix(430, roof.x, smooth(leap))
    const hy = flee > 0 ? 340 - 330 * out(flee) + 40 : mix(690, roof.y, smooth(leap)) - 150 * arc(leap)
    const flying = (leap > 0 && leap < 1) || flee > 0
    const calmHen = leap === 1 && !flee
    put('hen', hx, hy, flying ? -14 * Math.sin(t * 24) : -rot * 0.5, (flying && !flee ? -1 : 1) * mix(1.35, 0.72, leap), mix(1.35, 0.72, leap) * (1 - 0.2 * knock(t - 2, 10)))
    show('hen', leap > 0 && t < 4.5 ? 1 : 0)
    put('henWing', 0, 0, flying ? 55 * Math.sin(t * 52) : 14 * beat, 1, flying ? 1.25 : 1)
    put('henHead', calmHen ? 7 * beat : 0, calmHen ? 4 * beat : -3, calmHen ? 12 * beat : 9 * Math.sin(t * 40))
    put('henLegs', 0, 0, flying ? 22 * Math.sin(t * 44) : 0)
    const rope = smooth(span(t, STOP - 0.35, 0.5))
    put('basket', 352, mix(60, 330, rope) - 5 * bass - 60 * into(span(t, CHARGE, 0.4)), 15 * swing(t - STOP + 0.1, 0.8, 0.7) + 6 * groove * playing, 0.62)

    // ── Brakes: two walls of dust that roll past the wheels.
    for (let i = 0; i < DUST; i++) {
      const s = i % 2 ? 1 : -1
      const start = i < 10 ? BRAKE + 0.03 + i * 0.035 : BURST + 0.25 + (i - 10) * 0.14
      const u = span(t, start, i < 10 ? 0.72 : 0.36)
      const back_ = at(s * 108, -8)
      put('d' + i, back_.x + s * (24 + 74 * rnd(i)) * out(u) * (i < 10 ? 1 : k), back_.y - (10 + 54 * rnd(i + 3)) * u * (i < 10 ? 1 : k), s * 60 * u + i * 30, (i < 10 ? 1.35 : 0.8 * k) * (0.55 + 0.6 * rnd(i + 7)) * back(clamp(u * 3)) * (1 - into(u)))
      show('d' + i, u === 0 || u === 1 || gone ? 0 : 1)
    }

    // ── The passenger comes through the roof like toast.
    const open = back(span(t, POP - 0.09, 0.16), 2.4)
    put('lid', 0, 0, 0, 1, t < POP - 0.09 ? 0.02 : open * (1 + 0.1 * swing(t - POP, 5, 5)))
    const spring = back(span(t, POP, 0.34), 2.7)
    const nod = playing * (7 * bass + 2 * beat)
    const seat = at(5 * groove * playing, -214 - 145 * spring + nod)
    let x = seat.x
    let y = seat.y
    let turned = rot * 0.8 - 9 * groove * playing * span(t, POP + 0.3, 0.2) + 10 * swing(t - POP - 0.1, 3, 5)
    let ax = k * 1.27 * (1 - 0.16 * swing(t - POP, 3.2, 6))
    let ay = k * 1.27 * (1 + 0.2 * swing(t - POP, 3.2, 6) - 0.05 * bass * playing)
    // Off before it charges: up, over, and down into the row while the dust hides the change.
    const LEAP = CHARGE - 0.08
    if (t > LEAP) {
      const u = span(t, LEAP, HOME - LEAP)
      const go = smooth(u)
      x = mix(195, dx, go)
      y = mix(388, dy, go * go) - 190 * arc(Math.min(1, u * 1.08))
      turned = -360 * smooth(span(t, LEAP + 0.05, HOME - LEAP - 0.12))
      const size = mix(1.2, 0.32, go) + 0.42 * arc(u)
      const land = t >= HOME ? 0.5 * knock(t - HOME, 13) : 0
      ax = size * (1 - 0.12 * arc(u) + land)
      ay = size * (1 + 0.12 * arc(u) - land)
    }
    get('actor').style.zIndex = t > LEAP ? '1' : ''
    css('actor', `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${turned.toFixed(2)}deg) scale(${ax.toFixed(3)},${ay.toFixed(3)})`)
    show('actor', t < POP ? 0 : visible ? 1 - span(t, HOME + 0.1, 0.12) : 1)
    const cap = span(t, CAP - 0.3, 0.3)
    put('hat', -46 * (1 - cap), -120 * arc(Math.min(1, cap * 0.5 + 0.5)) * (cap < 1 ? 1 : 0) - 7 * swing(t - CAP, 4, 8) - 7 * bass * playing, cap < 1 ? -540 * (1 - cap) : 7 * swing(t - CAP, 3.4, 6), 1, 1 - 0.18 * knock(t - CAP, 12))
    show('hat', cap > 0 ? 1 - span(t, 4.5, 0.12) : 0)
    for (const s of [-1, 1]) {
      const grab = back(span(t, POP + 0.12, 0.18), 2)
      put('grip' + s, 0, 30 * (1 - grab) - (s > 0 === groove > 0 ? 13 : 3) * beat * playing + 60 * span(t, LEAP, 0.1), 0, 1, Math.max(0.001, grab * (1 - span(t, LEAP, 0.1))))
    }
    for (let i = 0; i < SPARKS; i++) {
      const from = i < 7 ? POP : PLATE
      const u = span(t, from + 0.02, 0.46)
      const a = i < 7 ? Math.PI * (1.08 + (i / 6) * 0.84) : ((i - 7) / 7) * TAU + 0.3
      const c = i < 7 ? at(0, -290) : at(0, -52)
      const r = (i < 7 ? 165 : 150) * out(u)
      put('sp' + i, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * (i < 7 ? 0.95 : 0.5) + 40 * u * u, 200 * u + i * 40, u === 0 || u === 1 ? 0 : (0.55 + 0.4 * rnd(i)) * back(clamp(u * 3)) * (1 - into(u)))
    }

    // ── The name is on the number plate, where a driver would put it.
    const drop = span(t, PLATE - 0.2, 0.2)
    const plate = at(0, -50)
    const slam = mix(2.5, 1, into(drop)) * (1 + 0.1 * swing(t - PLATE, 4.5, 8))
    css('plate', `translate(${(plate.x - 195).toFixed(2)}px,${mix(plate.y - 60, plate.y, into(drop)).toFixed(2)}px) rotate(${(rot + 16 * (1 - drop) + 7 * swing(t - PLATE, 3, 5)).toFixed(2)}deg) scale(${(sx * slam).toFixed(3)},${(sy * slam * (1 - 0.15 * knock(t - PLATE, 12))).toFixed(3)})`)
    show('plate', gone ? 0 : clamp(drop * 4))
    if (has('title')) {
      const strip = at(0, -237)
      css('title', `translate(${(strip.x - 195).toFixed(2)}px,${strip.y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${(sx * back(span(t, STOP + 0.1, 0.24))).toFixed(3)},${Math.max(0.001, sy * back(span(t, STOP + 0.1, 0.24))).toFixed(3)})`)
      show('title', gone ? 0 : 1)
    }

    // ── «وسّع يا عم!» in the horn's own shape.
    const bang = back(span(t, WORDS[0] - 0.1, 0.2), 2.4)
    const blow = into(span(t, CHARGE - 0.06, 0.2))
    css('sign', `translate(0,${(184 - 6 * bass - 330 * blow).toFixed(2)}px) rotate(${(-5 + 2 * groove * playing + 7 * swing(t - WORDS[1], 3.6, 6) - 18 * blow).toFixed(2)}deg) scale(${Math.max(0.001, bang * (1 + 0.09 * knock(t - WORDS[1], 9))).toFixed(3)},${Math.max(0.001, bang * (1 - 0.1 * knock(t - WORDS[1], 12))).toFixed(3)})`)
    show('sign', t < WORDS[0] - 0.1 || blow === 1 ? 0 : 1)
    for (let i = 0; i < 2; i++) {
      const u = span(t, WORDS[i]! - 0.12, 0.12)
      const hit = t - WORDS[i]!
      const size = mix(2.8, 1, into(u)) * (1 + 0.15 * swing(hit, 4.4, 8) + 0.05 * beat)
      css('word' + i, `translateY(${(i ? -3 * beat : 3 * beat).toFixed(2)}px) rotate(${((i ? -15 : 15) * (1 - u) + 3 * swing(hit, 4, 6)).toFixed(2)}deg) scale(${size.toFixed(3)})`)
      show('word' + i, clamp(u * 3))
    }

    // ── It drives through the screen, and leaves the alley's dust behind. The lobby is under it.
    for (let i = 0; i < CLOUDS; i++) {
      const col = i % 4
      const row = Math.floor(i / 4)
      const inn = back(span(t, CHARGE + 0.17 + 0.05 * rnd(i) + (6 - row) * 0.014, 0.19), 1.1)
      const off = smooth(span(t, 4.5 + 0.08 * rnd(i + 5), 0.4))
      const tx = 195 + (col - 1.5) * 122 + (row % 2 ? 34 : -30)
      const ty = 26 + row * 132
      const a = Math.atan2(ty - 440, tx - 195)
      put('big' + i, mix(195, tx, inn) + Math.cos(a) * 170 * off, mix(600, ty, inn) + Math.sin(a) * 110 * off, i * 47 + 60 * inn + 70 * off, 3.5 * inn * (1 - off))
      show('big' + i, inn > 0 && off < 1 ? 1 : 0)
    }
    for (let i = 0; i < 3; i++) {
      const u = span(t, HOME + i * 0.05, 0.24)
      set('ring' + i, 'cx', dx)
      set('ring' + i, 'cy', dy)
      set('ring' + i, 'r', 14 + 44 * out(u))
      show('ring' + i, visible && u > 0 ? 1 - u : 0)
    }
  }
}
