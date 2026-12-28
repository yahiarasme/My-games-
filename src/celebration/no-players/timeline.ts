import { arc, back, into, knock, mix, out, rig, rnd, smooth, span, swing, TAU } from '@/entrance/motion'
import type { Draw } from '@/entrance/useRun'
import { reach, sheet } from '../kit'
import beats from './beats.json'
import { DUST, GOLD_BITS, WIND } from './Stage'

const B = beats
// The room, in canvas units. The seat sits on the chair; every other number follows from where the player's hips are.
const CHAIR = { x: 135, y: 625, s: 1.23 }
const TABLE = { x: 250, y: 632, s: 1.1 }
const GLASS = { x: TABLE.x + 7, y: TABLE.y - 152 * TABLE.s + 3, s: 1.1 }
const FAN = { x: 348, y: 636, s: 1.05 }
const HIPS = { x: 135, y: 509 }
const S = 1.1
const ARM = { upper: 40, fore: 44 }
const SHOULDER = { L: [-40, 12] as const, R: [40, 12] as const }

const n = (v: number) => v.toFixed(1)
/** A fall that lands at `u = 1` and bounces `h` units twice more. */
const fall = (u: number) => (u < 1 ? 1 - u * u : 0)
const bounce = (s: number, h: number) => (s <= 0 ? 0 : h * Math.abs(Math.sin(s * 11)) * Math.exp(-s * 9))
/** Where a point of the player's drawing is on the canvas, given how the player sits right now. */
const world = (lx: number, ly: number, r: number, s: number, hx: number, hy: number) => {
  const c = Math.cos((r * Math.PI) / 180)
  const si = Math.sin((r * Math.PI) / 180)
  const x = (lx - 0) * s
  const y = (ly - 80) * s
  return [hx + x * c - y * si, hy + x * si + y * c] as const
}
const local = (wx: number, wy: number, r: number, s: number, hx: number, hy: number) => {
  const c = Math.cos((-r * Math.PI) / 180)
  const si = Math.sin((-r * Math.PI) / 180)
  const x = (wx - hx) / s
  const y = (wy - hy) / s
  return [x * c - y * si, 80 + x * si + y * c] as const
}

export function animateNoPlayers(root: HTMLElement, reveal?: () => void): Draw {
  const { put, show, set, css } = rig(root)
  let revealed = false
  /** For parts that are HTML: the same move, turn and scale, around the part's own middle. */
  const pin = (key: string, x: number, y: number, r = 0, sc = 1) => css(key, `translate(${n(x)}px,${n(y)}px) rotate(${n(r)}deg) scale(${sc.toFixed(3)})`)

  return (t, dx, dy, visible) => {
    // ── The room that was never going to be this: dark, a searching light, a banner and gold
    const cut = B.cut
    const shake = (when: number, size: number) => size * knock(t - when, 12) * Math.sin((t - when) * 80)
    show('shade', t < cut ? 1 : 1 - smooth(span(t, cut, 0.06)))
    const searching = t < cut
    put('spot', 195, -90, mix(-34, 30, smooth(span(t, 0, cut))) + 4 * Math.sin(t * 9))
    show('spot', searching ? 0.9 : 0)
    const unroll = span(t, B.banner, 0.5)
    const drop = Math.max(0, t - cut)
    put('banner', 195, 290 + 1100 * drop * drop, 5 * Math.sin(t * 6) + 40 * drop, 1, back(unroll, 1.4) * (searching ? 1 : 1), 0)
    show('banner', t < B.banner ? 0 : drop > 0.6 ? 0 : 1)
    for (let i = 0; i < GOLD_BITS; i++) {
      const rise = 140 + rnd(i) * 260
      const born = rnd(i + 90) * 0.4
      const y = t < cut ? 900 - (t - born) * rise : 900 - (cut - born) * rise + 600 * drop * drop
      const x = 20 + rnd(i + 30) * 350 + 14 * Math.sin(t * 3 + i)
      put('gold' + i, x, y, (t * 120 + i * 40) % 360, 0.8 + rnd(i + 5) * 0.7)
      show('gold' + i, t < born ? 0 : t < cut ? 1 : Math.max(0, 1 - drop * 3))
    }

    // ── The cut: the real café, the same instant the music would have peaked
    const lit = span(t, cut, 0.05)
    show('cafe', lit)
    css('world', `translate(${n(shake(cut, 5))}px,${n(shake(B.drop + 0.2, 4) + shake(B.set + 0.1, 2) + shake(B.word0, 7) + shake(B.word1, 7))}px)`)
    const wind = span(t, B.gust, 0.4) * (1 - span(t, B.cover, 0.1))
    const gentle = span(t, B.fan, 0.6)
    put('bulb', 330, -500, 3 * Math.sin((t - cut) * 1.6) * Math.exp(-(t - cut) * 0.25) + 3 * gentle * Math.sin(t * 2.2) + 9 * wind * Math.sin(t * 8) - 3 * knock(t - cut, 3))
    show('halo', 0.85 + 0.12 * Math.sin(t * 17))
    show('beam', 0.85 * smooth(span(t, cut + 0.05, 0.5)))
    for (let i = 0; i < DUST; i++) {
      const u = (rnd(i) + t * 0.012 * (1 + rnd(i + 3))) % 1
      const v = rnd(i + 7)
      const bx = 30 + 80 * v + 220 * u
      const by = 330 + 460 * u
      put('dust' + i, bx + 10 * Math.sin(t * 0.9 + i), by + 8 * Math.cos(t * 0.7 + i * 2), 0, 1)
      show('dust' + i, lit * (0.3 + 0.6 * Math.abs(Math.sin(t * 1.3 + i))))
    }

    // ── The furniture arrives
    const cu = span(t, B.chair, 0.3)
    const chairX = mix(-140, CHAIR.x, out(cu)) + 14 * Math.exp(-Math.max(0, t - B.chair - 0.3) * 14) * Math.sin(Math.max(0, t - B.chair - 0.3) * 40)
    put('chair', chairX, CHAIR.y, -10 * (1 - out(cu)) + 2 * swing(t - B.chair - 0.3, 5, 9), CHAIR.s)
    show('chair', t < B.chair ? 0 : 1)
    const seatHit = knock(t - B.seat, 9)
    put('chairBody', 0, -94, 0, 1 + 0.04 * seatHit, 1 - 0.07 * seatHit)

    const tu = span(t, B.table, 0.2)
    put('table', TABLE.x, TABLE.y - 700 * fall(tu) - bounce(t - B.table - 0.2, 16), 0, TABLE.s * (1 + 0.05 * knock(t - B.table - 0.2, 14)), TABLE.s * (1 - 0.04 * knock(t - B.table - 0.2, 14)))
    show('table', t < B.table ? 0 : 1)

    const gu = span(t, B.glass, 0.14)
    const sit = t - B.glass - 0.14
    const held = t > B.reach + 0.28 && t < B.set + 0.02
    put('glass', GLASS.x, GLASS.y - 560 * fall(gu) - bounce(sit, 7), 0, GLASS.s * (1 + 0.08 * knock(sit, 16)), GLASS.s * (1 - 0.1 * knock(sit, 16)))
    show('glass', t < B.glass || held ? 0 : 1)
    // The tea does not stop when the glass does. It also leaves a little at every sip.
    const sip = span(t, B.sip, 0.1) * (1 - span(t, B.sip + 0.6, 0.01))
    const level = 4 + 9 * smooth(span(t, B.sip, 0.1))
    const slosh = 14 * swing(sit, 5.2, 6) + 7 * swing(t - B.clink, 6, 8) + 10 * Math.sin((t - B.lift) * 9) * (held ? span(t, B.lift, 0.3) * (1 - sip) : 0)
    put('tgTea', 0, -44 + level, slosh, 1, 1)
    put('hgTea', 0, -44 + level, slosh, 1, 1)

    const fu = span(t, B.fan, 0.22)
    put('fan', FAN.x, FAN.y - 760 * fall(fu) - bounce(t - B.fan - 0.22, 14), 0, FAN.s * (1 + 0.06 * knock(t - B.fan - 0.22, 14)), FAN.s * (1 - 0.05 * knock(t - B.fan - 0.22, 14)))
    show('fan', t < B.fan ? 0 : 1)
    const run = Math.max(0, t - B.fan - 0.3)
    const spin = run < 0.7 ? (3.2 * run * run) / 1.4 : 3.2 * (0.35 + (run - 0.7))
    put('blades', 0, -26, spin * 360, 1)
    show('blur', 0.32 * smooth(span(t, B.fan + 0.3, 0.7)))
    const yaw = Math.sin(TAU * 0.4 * run) * 0.5 * smooth(span(t, B.fan + 0.5, 0.5))
    put('fanHead', 0, 0, 0, Math.cos(yaw), 1, yaw * 6)
    // Loose paper edges follow the fan: it blows toward the table when its face points at it.
    const blow = Math.max(0, Math.sin(yaw * 2 - 0.6)) * smooth(span(t, B.fan + 0.6, 0.3)) + wind * 2.2
    for (let i = 0; i < 2; i++) put('flap' + i, i ? 22 : -34, -152, (i ? -1 : 1) * (6 + 24 * blow + 6 * Math.sin(t * 13 + i * 2)), 1)

    // ── The winner drops in, sits like it is nothing, and puts a leg over the other
    const du = span(t, B.drop, 0.18)
    const landed = t - B.drop - 0.18
    const sitY = HIPS.y - (HIPS.y + 330) * (1 - into(du)) * (t < B.drop + 0.18 ? 1 : 0) - bounce(landed, 12)
    const squash = knock(landed, 11)
    const lean = smooth(span(t, B.lean, 0.35)) * 5
    const blowSway = wind * 3 * Math.sin(t * 9)
    const wave = t > B.wave && t < B.raise ? Math.sin((t - B.wave) * 24) : 0
    const tilt = -lean + blowSway - 2.2 * span(t, B.sip, 0.1) * (1 - span(t, B.sip + 0.2, 0.15))
    const sy = 1 - 0.08 * squash + 0.012 * Math.sin(t * 2.2)
    css('actor', `translate(${n(HIPS.x)}px,${n(sitY)}px) rotate(${n(tilt)}deg) scale(${n(S * (1 + 0.05 * squash))},${n(S * sy)})`)
    show('actor', t < B.drop ? 0 : 1)
    const air = Math.max(0, 1 - span(t, B.drop + 0.18, 0.1))
    const rot = tilt
    const ax = HIPS.x
    const ay = Math.min(HIPS.y, sitY)

    // Legs: dangling, then the right one climbs the left knee.
    const cross = back(span(t, B.cross, 0.28), 1.5)
    const idle = Math.sin(t * 3.1) * 3 * span(t, B.cross + 0.3, 0.1)
    put('thighL', 0, 0, 3 * air * Math.sin(t * 20), 1)
    put('shinL', 0, 0, 5 * air * Math.sin(t * 17) + 2 * Math.sin(t * 1.9) * (1 - air), 1)
    put('thighR', 0, 0, -34 * cross + 4 * air * Math.sin(t * 19 + 1), 1)
    put('shinR', 0, 0, 124 * cross + idle + 6 * air * Math.sin(t * 16), 1)

    // Head: it looks right, waits, looks left, waits
    const glanceR = back(span(t, B.right, 0.16), 1.2) - back(span(t, B.left - 0.16, 0.14), 1.2)
    const glanceL = back(span(t, B.left, 0.16), 1.2) - back(span(t, B.centre, 0.14), 1.2)
    const look = glanceR - glanceL
    const tipBack = span(t, B.sip, 0.1) * (1 - span(t, B.sip + 0.25, 0.15))
    const nod = wave * 3 + (t > B.wave ? 2 * swing(t - B.wave, 1.2, 1.4) : 0)
    const roll = 11 * look + 3 * Math.sin(t * 1.7) * smooth(span(t, B.lean, 0.3)) - 7 * tipBack + 2 * lean * -0.5 + 3 * nod
    css('head', `translate(${n(10 * look)}px,${n(-3 * tipBack + 2 * air * Math.sin(t * 20))}px) rotate(${n(roll)}deg) scale(${n(1 - 0.07 * Math.abs(look))},1)`)

    // Paper: unfolds with a flourish, comes down to look around, goes back up at the end
    const unfold = back(span(t, B.paper, 0.3), 1.3)
    const lowered = smooth(span(t, B.lower, 0.22)) * (1 - smooth(span(t, B.raise, 0.18)))
    const folded = 1 - 0.7 * lowered
    const flutter = 3 * Math.sin(t * 5) + 9 * blow + (1 - span(t, B.paper + 0.3, 0.2)) * 8 * Math.sin(t * 22)
    const ph = t * 4
    const open = Math.max(0.02, unfold * folded)
    const top = mix(-104, 6, lowered)
    const gone = t >= B.fly
    const stage = unfold > 0.01 && !gone
    put('news', 0, top, 2 * Math.sin(t * 1.7) + mix(0, -7, lowered), 1, 1)
    set('newsSheet', 'd', sheet(126, 118 * open, flutter, ph, 3 * (1 - lowered) * Math.abs(Math.sin(t * 5))))
    put('newsPrint', 0, 2, 0, 1.15, 1.2 * open)
    show('news', stage ? 1 : 0)
    show('newsPrint', open > 0.3 ? 1 : 0)

    // Arms: hold the paper; the right one leaves it for the tea and then makes a point
    const hold = (side: 'L' | 'R', gx: number, gy: number, bend: 1 | -1) => {
      const [sx, sy2] = SHOULDER[side]
      const k = reach(gx - sx, gy - sy2, ARM, bend)
      put('arm' + side, 0, 0, k.a1, 1)
      put('fore' + side, 0, 0, k.a2, 1)
    }
    const edgeY = mix(-46, 12, lowered)
    const edgeX = 61 + 4 * Math.sin(t * 5) * (1 - lowered)
    // Falling: arms up.
    const flail = air * 70
    if (air > 0.01) {
      show('hglass', 0)
      put('armL', 0, 0, 150 + 20 * Math.sin(t * 22) - flail * 0, 1)
      put('foreL', 0, 0, 20, 1)
      put('armR', 0, 0, -150 - 20 * Math.sin(t * 19), 1)
      put('foreR', 0, 0, -20, 1)
    } else {
      const slump = 1 - span(t, B.paper - 0.1, 0.2)
      hold('L', -edgeX + slump * 20, edgeY + slump * 54, -1)
      // The right hand: paper, then glass, then paper again.
      const base = [edgeX - slump * 20, edgeY + slump * 54] as const
      const [gxw, gyw] = [GLASS.x, GLASS.y - 26]
      const [lgx, lgy] = local(gxw, gyw, rot, S, ax, ay)
      const sipSpot = [20, -6] as const
      const toGlass = smooth(span(t, B.reach, 0.26))
      const lifted = smooth(span(t, B.lift, 0.3))
      const putBack = smooth(span(t, B.sip + 0.14, 0.2))
      const wavePose = t >= B.wave && t < B.raise
      let tx = base[0]
      let ty = base[1]
      if (t >= B.reach) {
        const free = lowered > 0 ? [26, 24] : base
        const a = mix(free[0]!, lgx, toGlass)
        const b = mix(free[1]!, lgy, toGlass)
        const upX = mix(a, sipSpot[0], lifted)
        const upY = mix(b, sipSpot[1], lifted)
        tx = mix(upX, lgx, putBack)
        ty = mix(upY, lgy, putBack)
        if (t > B.set + 0.02) {
          const home = smooth(span(t, B.set + 0.02, 0.16))
          tx = mix(lgx, 32, home)
          ty = mix(lgy, 24, home)
        }
      }
      if (wavePose) {
        tx = 56 + 12 * wave
        ty = -22 + 8 * Math.abs(wave)
      }
      if (t >= B.raise && t < B.raise + 0.2) {
        const up = smooth(span(t, B.raise, 0.18))
        tx = mix(56, edgeX, up)
        ty = mix(-22, edgeY, up)
      }
      if (t >= B.raise + 0.2) {
        tx = edgeX
        ty = edgeY
      }
      hold('R', tx, ty, 1)
      // The glass leaves the table in the hand and comes back
      const inHand = t >= B.reach + 0.28 && t < B.set + 0.02
      show('hglass', inHand ? 1 : 0)
      const tilt2 = -34 * lifted * (1 - putBack)
      put('hglass', tx, ty, tilt2, 1)
      const handW = world(tx, ty, rot, S, ax, ay)
      steam(handW[0], handW[1] - 36, t, inHand ? 1 : 0.7)
    }

    function steam(sx: number, sy3: number, tt: number, size: number) {
      for (let i = 0; i < 3; i++) {
        const phase = (tt * 0.9 + i / 3) % 1
        const a = sx + (i - 1) * 7
        const rise = 62 * size * phase
        const wob = 9 * Math.sin(tt * 3.4 + i * 2.1 + phase * 6)
        const d = `M${n(a)} ${n(sy3)}Q${n(a + wob)} ${n(sy3 - rise * 0.5)} ${n(a - wob * 0.5)} ${n(sy3 - rise)}`
        set('steam' + i, 'd', d)
        show('steam' + i, tt < B.glass + 0.25 ? 0 : Math.sin(phase * Math.PI) * 0.9)
      }
    }
    if (air > 0.01) steam(GLASS.x, GLASS.y - 60, t, 0.7)

    // ── The cat and the cricket, who have seen everything
    const yawn = span(t, B.yawn, 0.5)
    const mouth = arc(yawn) ** 0.6
    put('catJaw', 0, 12, 0, 1 + 0.4 * mouth, 1 + 11 * mouth)
    put('catEyes', 0, 0, 0, 1, 1 - 0.8 * mouth)
    put('catHead', 0, -58, 4 * Math.sin(t * 1.4) - 5 * mouth, 1 + 0.05 * mouth, 1)
    put('tail', 0, 0, 7 * Math.sin(t * 2.1), 1)
    put('cat', 52, 672, 0, 1.15)
    for (let i = 0; i < 4; i++) {
      const a = B.cricket[i]!
      const u = span(t, a, 0.15)
      if (t >= a && t <= a + 0.15) {
        const sx = 395 - (i + u) * 100
        put('cricket', sx, 690 - 26 * arc(u), -30 * Math.cos(u * Math.PI) * 0.6, 1.5)
        show('cricket', 1)
      } else if (t > a + 0.15 && (i === 3 || t < B.cricket[i + 1]!)) {
        put('cricket', 395 - (i + 1) * 100, 690, 0, 1.5)
        show('cricket', 1)
      }
    }
    if (t < B.cricket[0]! || t > B.cricket[3]! + 0.5) show('cricket', 0)

    // ── The words, one at a time, in the order a person would say them
    const slam = (key: string, at: number, x: number, y: number, r: number) => {
      const u = span(t, at, 0.16)
      const s = t < at ? 0 : mix(3.2, 1, out(u)) + 0.12 * knock(t - at - 0.16, 10) * Math.sin((t - at) * 36)
      pin(key, x, y, r * (1 + 2 * (1 - out(u))), Math.max(0.001, s))
      show(key, t < at ? 0 : Math.min(1, u * 6))
    }
    slam('w0', B.word0, 195, 146, -4)
    slam('w1', B.word1, 195, 224, 3)
    const tag = span(t, B.name, 0.2)
    pin('plaque', 195, mix(-60, 300, back(tag, 1.2)), 2 * Math.sin(t * 1.3) * tag, 1)
    show('plaque', t < B.name ? 0 : 1)

    // ── The exit: the fan blows the paper off its hands, onto the camera, and off again
    for (let i = 0; i < WIND; i++) {
      const born = B.gust + i * 0.035
      const u = span(t, born, 0.34)
      put('wind' + i, mix(340, 60 - 80 * rnd(i), u), 340 + (i % 4) * 48 + 18 * rnd(i + 1) + 10 * Math.sin(t * 20 + i), 0, 0.6 + rnd(i + 2))
      show('wind' + i, t < born || u >= 1 ? 0 : 0.8 * arc(u))
    }
    const f = span(t, B.fly, B.cover - B.fly)
    const leave = span(t, B.cover + 0.02, B.home - B.cover - 0.1)
    // From the reader's hands to filling the frame, turning as it comes, then peeling off the other way.
    const start = world(0, -50, rot, S, ax, ay)
    const sc = mix(0.72, 3.9, into(f) * 0.6 + f * 0.4)
    const px = mix(start[0], 195, smooth(f)) + (leave * leave) * -760
    const py = mix(start[1] - 30, 422, smooth(f)) + (leave * leave) * -420
    const pr = mix(-6, 0, f) + 540 * f * f * 0 + 38 * Math.sin(f * TAU * 0.5) - 52 * leave * leave
    put('flyer', px, py, pr, sc + 0.5 * leave, sc + 0.5 * leave)
    show('flyer', gone ? 1 : 0)
    // Once the paper covers everything the café has done its work: only the podium is left behind it.
    const covered = t >= B.cover
    show('world', covered ? 0 : 1)
    if (t >= B.cover - 0.06 && !revealed) {
      revealed = true
      reveal?.()
    }

    // ── The winner lands on the podium
    const c = span(t, B.cover + 0.02, B.home - B.cover - 0.02)
    const cx = dx
    const cy = mix(dy - 300, dy, out(c)) - bounce(t - B.home + 0.02, 10)
    pin('chip', cx, cy, 0, mix(1.7, 1, out(c)))
    show('chip', t < B.cover + 0.02 ? 0 : 1)
    void visible
  }
}
