import { arc, back, clamp, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '../motion'
import type { Draw } from '../useRun'
import beats from './beats.json'
import { BOLTS, DUST, FLAMES, HOUSES, LINES, PAPERS, PUFFS, RAYS, SMOKE, SPARKS } from './Stage'

const { alarm: ALARM, pass: PASS, gone: GONE, revs: REVS, back: BACK, slam: SLAM, skid: SKID, reveal: REVEAL, words: WORDS, name: NAME, shades: SHADES,
  rear: REAR, launch: LAUNCH, home: HOME } = beats

const ROAD = 692
const K = 0.84
const AXLE = ROAD - 46 * K
const X = 188
const FRONT = 0.93

const n = (v: number) => v.toFixed(1)
/** A blip of the throttle: up at once, down with a wobble. */
const rev = (t: number) => REVS.reduce((v, at) => Math.max(v, t < at ? 0 : Math.min(1, (t - at) / 0.05) * Math.exp(-(t - at) * 7)), 0)

export function animateBiker(root: HTMLElement): Draw {
  const { put, show, set, css, has, get } = rig(root)
  const side = get('sideBike')
  const front = get('frontBike')

  return (t, dx, dy, visible) => {
    const gas = rev(t)
    const tick = Math.sin(t * 95) // The engine never sits still.
    const jolt = (when: number, size: number, decay = 9) => size * knock(t - when, decay) * Math.sin((t - when) * 78)
    const rumble = 2.4 * into(span(t, 0, PASS)) * (1 - span(t, PASS + 0.1, 0.3))
    const leaving = span(t, LAUNCH, HOME - LAUNCH)

    css('world', `translate(${n(rumble * Math.sin(t * 83) + jolt(PASS + 0.06, 9) + jolt(SLAM, 6))}px,${n(rumble * Math.sin(t * 71 + 1) + jolt(SLAM, 13) + jolt(REVS[1]!, 2.5) + jolt(REVS[2]!, 3.5) + jolt(NAME, 5))}px)`)
    show('shade', 0.72 * smooth(span(t, 0, 0.35)) * (1 - smooth(span(t, LAUNCH + 0.02, 0.34))))

    // ── First the kerb, a cat, and two lights that were not there a moment ago.
    const near = span(t, 0.08, PASS - 0.05)
    const close = near ** 2.6
    const kerb = back(span(t, 0, 0.26), 1.2)
    put('porch', 0, 690 + 200 * (1 - kerb))
    show('porch', t > GONE ? 0 : 1)
    const lx = 338 + 34 * close
    const ly = 566 + 40 * close
    for (let i = 0; i < 2; i++) {
      put('far' + i, lx + (i ? 1 : -1) * mix(6, 46, close), ly + 2 * tick * near, 0, mix(0.1, 2.1, close))
      show('far' + i, t > PASS + 0.05 ? 0 : clamp(near * 9))
    }
    put('cone', lx, ly, -5 + 2 * Math.sin(t * 31), 0.4 + 0.8 * close, 0.3 + 1.2 * close)
    show('cone', t > PASS + 0.03 ? 0 : 0.35 * near + 0.5 * close)
    const heard = span(t, ALARM - 0.12, 0.09)
    const flee = span(t, ALARM + 0.09, 0.26)
    const bound = Math.abs(Math.sin(flee * Math.PI * 1.5))
    put('cat', 176 - 300 * into(flee) - 10 * arc(clamp(flee * 3)), 690 + 200 * (1 - kerb) - 26 * bound * (flee ? 1 : 0) - 16 * arc(span(t, ALARM - 0.04, 0.12)), flee ? -13 * Math.cos(flee * 14) : 0, 1.12 * (1 + 0.1 * arc(flee)), 1.12 * (1 - 0.1 * arc(flee)))
    show('cat', flee === 1 ? 0 : 1)
    show('sit', flee ? 0 : 1)
    show('run', flee ? 1 : 0)
    put('sit', 0, 0, 0, 1 - 0.1 * heard, 1 + 0.13 * heard)
    put('paws', 0, 0, 24 * Math.sin(flee * 26))
    set('tail', 'transform', `rotate(${n(9 * Math.sin(t * 9) - 38 * heard)} -20 -8)`)
    set('tail2', 'transform', `rotate(${n(9 * Math.sin(t * 9) - 38 * heard)} -20 -8)`)
    // Looks left, then snaps round to the light.
    put('catHead', flee ? -36 : 2, flee ? -36 : -50 - 6 * heard, flee ? -8 : -7 + 7 * heard, flee ? 0.82 : mix(-1, 1, smooth(heard)) || 0.01, flee ? 0.82 : 1)
    put('catEyes', 0, -1.5 * heard, 0, 1 + 0.32 * heard, 1 + 0.42 * heard)
    put('gasp', 34, -92, 16, back(heard))
    show('gasp', flee ? 0 : heard)

    // ── The first pass tears the night open behind it.
    const pass = span(t, PASS, GONE - PASS)
    const px = mix(760, -520, pass ** 1.15)
    const teeth = (x: number) => `M${n(x)} -400L${n(x + 44)} -120L${n(x - 26)} 90L${n(x + 52)} 260L${n(x - 18)} 430L${n(x + 40)} 560L${n(x - 40)} 700L${n(x + 30)} 860L${n(x)} 1300H2600V-400Z`
    set('wipe', 'd', t < PASS ? 'M0 0Z' : t > LAUNCH ? 'M0 0Z' : teeth(pass === 1 ? -760 : mix(860, -760, pass)))
    const bx = X
    const flight = into(leaving) * 0.55 + smooth(leaving) * 0.45
    const goX = mix(bx, dx, flight) + (dx < 195 ? 46 : -46) * arc(flight)
    const goY = mix(ROAD, dy + 13, flight) - 96 * arc(flight)
    const iris = t < LAUNCH ? 0 : 13 * (1 - out(span(t, LAUNCH, 0.33))) ** 1.25
    put('iris', mix(goX, dx, 0.2), mix(goY - 110, dy, 0.3), t * 60, iris)
    put('rim', mix(goX, dx, 0.2), mix(goY - 110, dy, 0.3), t * 60, iris && iris * 1.05 + 0.08)

    // ── Street. It moves because the bike does.
    const cam = -150 * out(span(t, PASS, 0.7)) + 900 * out(span(t, BACK, 1.45))
    const wrap = (v: number, size: number) => ((v % size) + size) % size
    for (let i = 0; i < HOUSES; i++) put('house' + i, wrap(i * 122 - cam * 0.7 + 500, HOUSES * 122) - 640, 586)
    put('far', -((cam * 0.16) % 70), 0)
    put('kerb', -(cam % 80), 0)
    put('dash', -(cam % 600) * 1, 0)
    const wind = 26 * Math.max(knock(t - PASS - 0.12, 2.4), 0.8 * knock(t - BACK - 0.2, 2)) + 5
    for (let i = 0; i < 2; i++) {
      put('line' + i, wrap(80 + i * 330 - cam * 0.7, 760) - 170, 330 + i * 58)
      for (let c = 0; c < 4; c++) put(`cloth${i}-${c}`, 0, 0, wind * Math.sin(t * (7 + c) + c * 1.7) * 0.5 + (t < BACK ? wind : -wind) * 0.6)
    }
    for (let i = 0; i < 3; i++) {
      const y = 604 + [0, 26, 52][i]!
      const tail = Math.max(-420, px)
      const fade = pass ? 1 - smooth(span(t, GONE - 0.04 + i * 0.05, 0.42)) : 0
      const sway = 15 * span(t, GONE - 0.1, 0.5)
      const d = `M${n(tail + 90)} ${y}Q${n(mix(tail, 640, 0.35))} ${n(y - 24 - sway * Math.sin(i * 2 + t * 6))} ${n(mix(tail, 640, 0.65))} ${n(y + 8 + sway * Math.cos(i + t * 5))}T700 ${y - 6}`
      set('neon' + i, 'd', d)
      set('core' + i, 'd', d)
      set('neon' + i, 'stroke-width', n(27 * fade + 0.1))
      set('core' + i, 'stroke-width', n(6 * fade + 0.1))
      show('neon' + i, fade * 0.75)
      show('core' + i, fade)
    }
    for (let i = 0; i < DUST; i++) {
      const u = (i + 0.5) / DUST
      const age = t - (PASS + (GONE - PASS) * u ** 0.87)
      const life = clamp(age / (0.7 + 0.3 * rnd(i)))
      put('dust' + i, mix(620, -240, u) + 60 * out(life), 676 - 52 * out(life) * rnd(i + 2) + 26 * rnd(i + 7), age * 80 * (rnd(i) - 0.5), age < 0 ? 0 : 0.95 * back(clamp(age * 7), 1.2) * (1 - into(life)) * (0.7 + 0.6 * rnd(i + 4)))
    }
    for (let i = 0; i < PAPERS; i++) {
      const age = t - PASS - 0.06 - 0.24 * (1 - i / PAPERS)
      const u = clamp(age / 1.02)
      const a = age * (3 + 2 * rnd(i)) + i
      put('paper' + i, 30 + i * 46 - 150 * out(u) * (0.4 + rnd(i)) + 34 * Math.sin(a), 640 - 420 * out(clamp(u * 1.6)) * (0.5 + 0.5 * rnd(i + 5)) + 330 * into(u), age * 190 * (rnd(i + 1) - 0.5) * 2, (age < 0 || u === 1 ? 0 : 1) * Math.cos(a * 1.3), age < 0 || u === 1 ? 0 : 0.95)
    }

    // ── Side view: the pass, the wheelie, the landing, the slide.
    const coming = t < PASS + (GONE - PASS)
    const ride = span(t, BACK, 0.44)
    const riding = t >= BACK - 0.02 && t < REVEAL
    const slide = span(t, SKID, REVEAL - SKID - 0.02)
    let x = px
    let y = AXLE
    let r = 0
    let sx = -K
    let sy = K
    let skew = 0
    if (coming) {
      // Smeared by its own speed.
      const smear = arc(pass)
      sx = -K * (1 + 0.3 * smear)
      sy = K * (1 - 0.08 * smear)
      skew = -9 * smear
      x += 98 * K
    } else {
      // Up on the back wheel, balancing, then down on both with a bang.
      const lift = smooth(span(t, BACK + 0.06, 0.24)) * (1 - into(span(t, SLAM - 0.17, 0.17)))
      const balance = 4 * Math.sin((t - BACK) * 15)
      r = -46 * lift + balance * lift - 5 * swing(t - SLAM, 3, 6)
      x = mix(-380, 74, out(ride)) + 84 * lift + 34 * smooth(span(t, 1.8, 0.3))
      sx = K
      // The tail comes round towards us; the nose stays pointed at where it was going.
      const yaw = smooth(span(t, SKID - 0.05, 0.44))
      x += 74 * out(span(t, SLAM, 0.3)) - 62 * smooth(span(t, SKID + 0.14, 0.44))
      y += 20 * yaw + 9 * arc(slide)
      r += -13 * arc(slide) + 9 * yaw
      sx = K * mix(1, 0.52, yaw)
      sy = K * mix(1, 1.07, yaw)
      skew = 11 * yaw
    }
    side.style.transform = `translate(${n(x)}px,${n(y)}px) rotate(${r.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg) scale(${sx.toFixed(4)},${sy.toFixed(4)})`
    side.style.visibility = (coming && pass) || riding ? 'visible' : 'hidden'
    if (coming || riding) {
      const locked = span(t, SKID, 0.1)
      const spin = coming ? t * 2600 : riding ? (t - BACK) * 1500 * (1 - 0.8 * locked) : 0
      put('sSpinR', 0, 0, spin)
      // In the air the front wheel only has the momentum it left with.
      put('sSpinF', 0, 0, coming ? t * 2600 : 700 * out(span(t, BACK, 0.9)) + 1500 * Math.max(0, t - SLAM) * (1 - 0.7 * locked))
      const thud = 21 * knock(t - SLAM, 8) * Math.cos((t - SLAM) * 21) * (t > SLAM ? 1 : 0)
      const squat = riding ? 7 * arc(span(t, BACK, 0.3)) : 5 * arc(pass)
      const dip = thud + squat
      const shiver = 0.9 * tick
      put('sRear', 0, 0)
      put('sFront', 196, 0 - (riding ? 9 * smooth(span(t, BACK + 0.1, 0.2)) * (1 - span(t, SLAM - 0.05, 0.05)) * -1 : 0))
      put('sFork', 0, 0.5 * dip)
      put('sBody', 0, dip + shiver, (riding ? 0.05 : 0.02) * dip)
      put('sBody0', 0, dip + shiver)
      put('sPipe', 0, 1.6 * Math.sin(t * 120), 1.4 * tick * (1 + gas))
      put('sLeg', 0, dip + shiver * 0.6)
      // The rider hangs back from the bars on the way up and folds over them on the way down.
      const lean = coming ? 17 : -15 * smooth(span(t, BACK + 0.08, 0.26)) * (1 - smooth(span(t, SLAM - 0.14, 0.16))) + 24 * knock(t - SLAM, 5) - 9 * smooth(slide)
      const hx = 28
      const hy = -104 + dip * 1.15
      put('sTorso', hx, hy, lean)
      const a = (lean * Math.PI) / 180
      const spot = (px0: number, py0: number) => [hx + px0 * Math.cos(a) - py0 * Math.sin(a), hy + px0 * Math.sin(a) + py0 * Math.cos(a)] as const
      const [shx, shy] = spot(26, -72)
      const barX = 154
      const barY = -112 + dip + shiver
      const twist = coming ? 0 : 7 * Math.sin((t - BACK) * 12) * (1 - slide) - 24 * smooth(slide)
      put('sBars', barX, barY, twist)
      const gx = barX - 28 - shx
      const gy = barY - 20 - shy
      // One arm: reaches from wherever the shoulder is to wherever the grip is.
      const reach = Math.hypot(gx, gy)
      put('sArm', shx, shy, (Math.atan2(gy, gx) - Math.atan2(30, 82)) * (180 / Math.PI), reach / 87, 1)
      put('sFringe', 0, 0, (coming ? 4 : 0) + 13 * Math.sin(t * 27))
      const [hdx, hdy] = spot(24, -140)
      css('sideHead', `translate(${n(hdx)}px,${n(hdy)}px) rotate(${n(0.55 * lean + 6 * swing(t - SLAM, 3.4, 5))}deg) scale(${coming ? -1.02 : 1.02},1.02)`)
      show('sTail', slide > 0 || Math.floor(t * 14) % 2 ? 1 : 0)
      show('sGlow', 0.75 + 0.25 * Math.sin(t * 21))
    }

    // ── Rubber, sparks and the bang.
    const mark = out(slide)
    const curve = `M${n(150)} ${ROAD + 4}C230 ${ROAD - 2} 300 ${ROAD + 12} 262 ${ROAD + 34}S150 ${ROAD + 40} 128 ${ROAD + 20}`
    for (const k of ['skid', 'skid2']) {
      set(k, 'd', curve)
      show(k, t < SKID ? 0 : k === 'skid' ? 0.85 : 0.7)
    }
    set('skid', 'stroke-dasharray', `${n(330 * mark)} 900`)
    show('skid2', mark === 1 ? 0.7 : 0)
    const bang = span(t, SLAM, 0.34)
    put('slam', 322, 474 - 26 * bang, -11 + 7 * swing(t - SLAM, 4, 7), t < SLAM ? 0 : 1.05 * back(clamp(bang * 3.4), 2.4) * (1 - into(span(t, SLAM + 0.26, 0.16))))
    for (let i = 0; i < SPARKS; i++) {
      const born = i < 8 ? SLAM : SKID + 0.02 + (i - 8) * 0.026
      const age = t - born
      const u = clamp(age / 0.32)
      const a = -0.35 - 1.5 * rnd(i) - (i % 2 ? 1.1 : 0)
      const d = 190 * out(u) * (0.5 + 0.6 * rnd(i + 3))
      const sX = (i < 8 ? 262 : 150 + 50 * Math.sin(i)) + Math.cos(a) * d
      put('spark' + i, sX, ROAD - 4 + Math.sin(a) * d * 0.8 + 110 * u * u, (Math.atan2(Math.sin(a) * 0.8 + u * 0.9, Math.cos(a)) * 180) / Math.PI, age < 0 || u === 1 ? 0 : 1.15 * (1 - u * u))
    }

    // ── Smoke: boils up from the back tyre, swallows everything, then opens like a door.
    for (let i = 0; i < SMOKE; i++) {
      const col = (i % 5) - 2
      const row = Math.floor(i / 5)
      // The tyre is at the bottom left: whatever is far from it is reached last.
      const born = SKID + 0.09 + 0.08 * Math.hypot((col + 1) * 0.55, row * 0.92)
      const age = t - born
      const grow = back(clamp(age / 0.24), 1)
      const settle = out(clamp(age / 0.36))
      const cx = X + col * 62 + 18 * (rnd(i) - 0.5)
      const cy = ROAD + 6 - row * 66 + 14 * (rnd(i + 9) - 0.5)
      const part = span(t, REVEAL - 0.02 + 0.09 * rnd(i + 3), 0.72)
      const dir = col === 0 ? (i % 2 ? 1 : -1) : Math.sign(col)
      const away = out(part)
      const cxx = mix(mix(138, cx, 0.5), cx, settle) + dir * (210 + 80 * rnd(i + 1)) * away
      const cyy = mix(mix(ROAD, cy, 0.7), cy, settle) + (row > 2 ? -90 : 26) * away
      put('smoke' + i, cxx, cyy, dir * (70 * away + 26 * Math.max(0, age)) + i * 50, age < 0 || part === 1 ? 0 : grow * (1.05 + 0.35 * rnd(i + 6)) * (1 - into(part) * 0.95))
    }

    // ── Three-quarters: the pose.
    const posed = t >= REVEAL - 0.1
    front.style.visibility = posed && t < HOME + 0.02 ? 'visible' : 'hidden'
    const nod = REVS.slice(1, 3).reduce((v, at) => v + swing(t - at, 3.3, 7), 0)
    const load = smooth(span(t, REVS[3]!, 0.22)) * (1 - smooth(span(t, REAR, 0.12)))
    const rise = back(span(t, REAR, 0.2), 1.1) * (1 - 0.55 * smooth(leaving))
    if (posed) {
      const inn = out(span(t, REVEAL - 0.1, 0.4))
      const kick = mix(1, 0.13, flight)
      const shake = (0.7 + 3 * gas + 2.2 * load) * tick
      const px0 = goX + 26 * load + 0.7 * shake
      const py0 = goY + (leaving ? 0 : 1)
      // Pivots on the back tyre, so the nose is what goes up.
      const pivot = 88
      const s = FRONT * kick * mix(0.94, 1, inn)
      const turn = 21 * rise - 1.6 * nod + 3 * load
      const a = (turn * Math.PI) / 180
      front.style.transform = `translate(${n(px0 + pivot * s * (1 - Math.cos(a)))}px,${n(py0 - pivot * s * Math.sin(a))}px) rotate(${turn.toFixed(2)}deg) scale(${(s * (1 + 0.05 * load)).toFixed(4)},${(s * (1 - 0.09 * load + 0.1 * arc(leaving))).toFixed(4)})`
      show('frontBike', visible ? 1 - span(t, HOME - 0.04, 0.05) : 1)
      put('fSpinF', 0, 0, 1300 * Math.max(0, t - REAR) + 60 * inn)
      put('fSpinR', 0, 0, 2300 * Math.max(0, t - REVS[3]!) + 60 * inn)
      const bob = 5 * nod + 11 * load + 0.8 * shake
      put('fBody0', 0, 0.6 * bob)
      put('fEngine', 0.8 * shake, 0.5 * bob)
      put('fTank', 0, 0.8 * bob)
      put('fPipe', 0.8 * shake, 0.6 * bob, 2.2 * shake * 0.6 + 5 * gas)
      put('fSteer', 0, -3.5 * nod, 2.2 * Math.sin(t * 5) - 3 * nod)
      put('fArms', 0, 0.6 * bob - 2 * nod, 1.4 * Math.sin(t * 5))
      put('seat', 34, -178 + bob, 4 * nod - 7 * rise + 5 * load)
      put('fTorso', 0, 0, 0, 1, 1 + 0.02 * Math.sin(t * 7))
      const cool = smooth(span(t, SHADES + 0.06, 0.24))
      css('frontHead', `translate(${n(30 + 3 * nod)}px,${n(-326 + 1.25 * bob + 2 * Math.sin(t * 7))}px) rotate(${n(9 * nod - 13 * cool * (1 - load) + 9 * load + 3 * Math.sin(t * 3.1) * (1 - cool))}deg) scale(1.2)`)
      for (let i = 0; i < 2; i++) {
        const blink = gas > 0.12 ? 1 : 0.34 + 0.1 * Math.sin(t * 9)
        show('lamp' + i, blink)
        put('lamp' + i, 0, 0, 0, 0.8 + 0.75 * gas)
      }
      show('fGlow', (0.62 + 0.38 * Math.max(gas, 0.5 + 0.5 * Math.sin(t * 8))) * (1 - leaving))
      put('fGlow', 0, 0, 0, 1 + 0.18 * gas)
      const hung = t - REVEAL
      put('plate', 0, 0, 10 * Math.sin(t * 7.4) + 16 * swing(hung, 1.8, 1.4) + 13 * nod - 18 * rise, back(span(t, REVEAL, 0.3)))
      for (const s2 of [-1, 1]) put('fringe' + s2, 0, 0, s2 * (8 * Math.sin(t * 9 + s2) + 20 * nod))
    }
    // Two bangs, two clouds, out of the pipe and off to the right.
    for (let i = 0; i < PUFFS * 2; i++) {
      const born = i < PUFFS ? REVS[1]! : REVS[2]!
      const j = i % PUFFS
      const age = t - born - 0.012 * j
      const u = clamp(age / (0.4 + 0.2 * rnd(i)))
      put('puff' + i, X + 146 + (30 + 100 * rnd(i + 2)) * out(u), ROAD - 60 - (20 + 80 * rnd(i + 8)) * u + 14 * (rnd(i) - 0.5), age * 190, age < 0 || u === 1 ? 0 : (0.24 + 0.4 * out(clamp(u * 3))) * (1 - into(u)))
    }

    // ── Glory: a rider like this comes with wings.
    const grand = t - WORDS[0]!
    const fold = 1 - into(span(t, LAUNCH - 0.03, 0.12))
    put('halo', X + 26, 430, t * 20, (0.2 + 0.9 * out(clamp(grand / 0.3))) * fold)
    show('halo', grand > 0 ? fold : 0)
    for (const s of [-1, 1]) {
      const beat = 5 * Math.sin((t - WORDS[0]!) * 7.4)
      put('wing' + s, X + 28 + s * 24 + 14 * load, 446 + 6 * load, s * (4 + beat * 0.6 - 9 * rise), s * 1.3 * (grand > 0 ? fold : 0), 1.3 * (grand > 0 ? fold : 0))
      ;['C', 'B', 'A'].forEach((k, i) => {
        const u = back(clamp((grand - 0.03 - (2 - i) * 0.05) / 0.3), 1.7)
        put('plume' + k + s, 0, 0, 62 * (1 - u) + beat * (1.5 - i * 0.4), 0.25 + 0.75 * u)
      })
    }
    for (let i = 0; i < FLAMES; i++) {
      const s = i % 2 ? 1 : -1
      const u = back(clamp((grand - 0.05 * Math.floor(i / 2)) / 0.24), 1.6)
      show('flame' + i, u > 0 && fold > 0 ? 1 : 0)
      const lick = 0.13 * Math.sin(t * 23 + i * 2.1)
      put('flame' + i, X + 14 + s * (54 + 40 * Math.floor(i / 2)), ROAD + 2, s * (6 + 5 * Math.floor(i / 2)) + 5 * Math.sin(t * 13 + i), s * (1.25 - 0.16 * Math.floor(i / 2)) * (1 - lick * 0.6), grand < 0 ? 0 : (1.45 - 0.2 * Math.floor(i / 2) + 0.7 * gas) * u * (1 + lick) * fold)
    }
    for (let i = 0; i < BOLTS; i++) {
      const [bX, bY, bR, bS] = ([[36, 372, -14, 1.05], [350, 356, 16, 1.1], [58, 128, 12, 0.72], [340, 452, 30, 0.7]] as const)[i]!
      const hit = t - NAME - i * 0.07
      const flick = Math.floor(t * 11 + i * 1.7) % 5 ? 1 : 0.35
      put('bolt' + i, bX, bY - 90 * (1 - into(clamp((hit + 0.1) / 0.1))), bR + 7 * swing(hit, 4, 5), hit < -0.1 ? 0 : bS * (1 + 0.35 * knock(hit, 9)) * fold)
      show('bolt' + i, hit < 0.14 ? 1 : flick)
    }

    // ── The sticker: slapped on, one word at a time.
    const torn = into(span(t, LAUNCH - 0.02, 0.16))
    css('sign', `translate(${n(-190 * torn)}px,${n(196 - 60 * torn + 2 * gas * tick)}px) rotate(${n(-5 - 16 * torn + 1.2 * Math.sin(t * 4))}deg) scale(${(1 + 0.03 * gas + 0.5 * torn).toFixed(3)})`)
    show('sign', grand < -0.12 ? 0 : 1 - torn)
    WORDS.forEach((when, i) => {
      const u = span(t, when - 0.11, 0.12)
      const hit = t - when
      css('word' + i, `translate(${n((i ? -70 : 70) * (1 - u))}px,0px) rotate(${n((i ? -20 : 20) * (1 - u) + 5 * swing(hit, 3.6, 6))}deg) scale(${(mix(2.8, 1, into(u)) * (1 + 0.12 * knock(hit, 12))).toFixed(3)},${(mix(2.8, 1, into(u)) * (1 - 0.14 * knock(hit, 12))).toFixed(3)})`)
      show('word' + i, clamp(u * 3))
    })
    const slap = span(t, NAME - 0.13, 0.13)
    const stuck = t - NAME
    css('name', `translate(0px,${n(-40 * (1 - into(slap)))}px) rotate(${n(12 * (1 - slap) + 4 * swing(stuck, 3, 5))}deg) scale(${(mix(2.6, 1, into(slap)) * (1 + 0.1 * knock(stuck, 11))).toFixed(3)},${(mix(2.6, 1, into(slap)) * (1 - 0.12 * knock(stuck, 11))).toFixed(3)})`)
    show('name', clamp(slap * 3))
    show('peel', stuck > 0 ? 1 : 0)
    put('swoosh', 0, 0, 0, out(clamp(stuck / 0.24)), 1)
    if (has('title')) {
      css('title', `translate(${n(X - 195 + 26)}px,${n(ROAD + 40)}px) scale(${Math.max(0.001, back(span(t, NAME + 0.14, 0.24)) * fold * 1.12).toFixed(3)})`)
      show('title', stuck > 0 ? 1 : 0)
    }

    // ── Glasses: tossed up, caught by the face.
    const toss = span(t, SHADES - 0.3, 0.3)
    put('wraps', 46 * (1 - toss), 90 * (1 - toss) - 150 * arc(toss ** 0.8) - 7 * Math.abs(swing(t - SHADES, 2.8, 8)), 380 * (1 - toss) + 5 * swing(t - SHADES, 3, 7), 1 + 0.1 * knock(t - SHADES, 12), 1 - 0.12 * knock(t - SHADES, 12))
    show('wraps', toss > 0 ? 1 : 0)
    put('glint', mix(-90, 90, smooth(span(t, SHADES + 0.1, 0.34))), 0)

    // ── Speed.
    const rush = Math.max(arc(span(t, PASS, 0.5)), riding ? 1 - smooth(span(t, SLAM - 0.1, 0.4)) : 0)
    for (let i = 0; i < LINES; i++) {
      const v = (900 + 900 * rnd(i)) * (t < BACK ? 1 : -1)
      const row = i < 18 ? 120 + i * 25 : 620 + (i - 18) * 26
      put('sl' + i, wrap(rnd(i + 5) * 900 + v * t, 900) - 160, row, t < BACK ? 180 : 0, (0.6 + 1.1 * rnd(i + 2)) * rush, 0.7 + 0.8 * rnd(i + 4))
      show('sl' + i, rush * (0.35 + 0.5 * rnd(i + 6)))
    }
    const stretch = into(span(t, REAR - 0.1, 0.36))
    put('rays', X, 470, 0, 1)
    show('rays', stretch)
    for (let i = 0; i < RAYS; i++) {
      const beat = (t * 5 + rnd(i)) % 1
      put('ray' + i, 0, 0, (i / RAYS) * 360 + 6 * rnd(i), (0.75 + 0.8 * beat) * (0.5 + stretch * 0.6), 0.5 + 1.4 * rnd(i + 3) * stretch)
    }

    // ── Out through the lobby: rubber on the page, a cloud, and you.
    if (leaving) {
      const steps = 14
      const pts = Array.from({ length: steps + 1 }, (_, i) => {
        const u = Math.max(0, flight - 0.55) + (i / steps) * (flight - Math.max(0, flight - 0.55))
        return `${i ? 'L' : 'M'}${n(mix(bx, dx, u) + (dx < 195 ? 46 : -46) * arc(u))} ${n(mix(ROAD, dy + 13, u) - 96 * arc(u))}`
      }).join('')
      const old = 1 - span(t, HOME + 0.04, 0.24)
      set('trail', 'd', pts)
      set('trail2', 'd', pts)
      set('trail', 'stroke-width', n(mix(20, 6, flight)))
      set('trail2', 'stroke-width', n(mix(6, 2, flight)))
      show('trail', 0.8 * old * (visible ? 1 : 1 - leaving))
      show('trail2', old * (visible ? 1 : 1 - leaving))
    } else {
      show('trail', 0)
      show('trail2', 0)
    }
    for (let i = 0; i < 8; i++) {
      const age = t - (HOME - 0.05) - 0.008 * i
      const u = clamp(age / 0.36)
      const a = (i / 8) * TAU
      put('end' + i, dx + Math.cos(a) * (9 + 36 * out(u)), dy + Math.sin(a) * (7 + 26 * out(u)), age * 200, age < 0 || !visible || u === 1 ? 0 : 0.36 * back(clamp(u * 5)) * (1 - into(u)))
    }
    const ring = span(t, HOME, 0.24)
    set('ring', 'cx', dx)
    set('ring', 'cy', dy)
    set('ring', 'r', 14 + 42 * out(ring))
    show('ring', visible && ring > 0 ? 1 - ring : 0)
  }
}
