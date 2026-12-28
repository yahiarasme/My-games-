// The moves every celebration shares: the winner's avatar stands up on a body, the name makes room, and all of it goes
// back exactly where the podium had it. Timing vocabulary lives in src/entrance/motion.ts.
import { back, mix, rig, smooth, span } from '@/entrance/motion'
import type { Spot } from './types'

/** Seconds to stand up, and to sit back down at the end. */
const UP = 0.32
const DOWN = 0.34
/** The podium avatar is 80 px across; the bodies were drawn for a head of 120. */
const HEAD = 40

/** `tall` is the height of the body: from the step to the collar. */
export function stageOf(spot: Spot, duration: number, tall: number) {
  const r = rig(spot.column)
  const end = duration / 1000 - DOWN
  /** The head, resting on the collar, relative to where the podium keeps it. */
  const stand = -(tall + HEAD - 7) - spot.headY
  return {
    ...r,
    /** 0 on the podium as it is, 1 while the celebration has it. Passes 1 a little on the way up. */
    presence: (t: number) => back(span(t, 0, UP), 1.4) * (1 - smooth(span(t, end, DOWN))),
    /** The two bodies at its sides. `move` gives each a CSS transform from its offset to the winner. */
    others(move: (x: number, i: number) => string) {
      spot.others.forEach(({ node, x }, i) => { node.style.transform = move(x, i) })
    },
    /** Moves the real avatar. `x` and `y` are on top of the standing pose. */
    head(k: number, x: number, y: number, turn: number, sx = 1, sy = 1) {
      r.css('avatar', `translate(${x.toFixed(1)}px,${(stand * k + y).toFixed(1)}px) rotate(${turn.toFixed(2)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`)
    },
    /** The podium's own little crown rides along, and sits closer than it does at rest. */
    crown(k: number, x: number, y: number, turn: number, size = 1) {
      r.css('crown', `translate(${x.toFixed(1)}px,${((stand + 9) * k + y).toFixed(1)}px) rotate(${turn.toFixed(2)}deg) scale(${Math.max(0.001, size).toFixed(3)})`)
    },
    name(k: number) {
      const u = Math.min(1, k)
      // A little smaller, so that a long name keeps clear of the step's sides.
      r.css('label', `translateY(${(spot.nameDrop * u).toFixed(1)}px) scale(${(1 - 0.1 * u).toFixed(3)})`)
    },
    /** Slams a word in, at `x`, `y` from the step's middle. */
    word(key: string, t: number, at: number, x: number, y: number, turn: number, size = 1) {
      const u = span(t, at, 0.15)
      const hit = Math.max(0, t - at - 0.15)
      const s = size * (mix(2.1, 1, u) + 0.12 * Math.exp(-hit * 11) * Math.sin(hit * 38))
      r.put(key, x, y, turn, s * (1 - smooth(span(t, end, DOWN * 0.6))))
      r.show(key, Math.min(1, u * 3) * (1 - span(t, end, DOWN * 0.6)))
    },
  }
}

/** Room for the lettering above a neighbour's head. */
const LIFT = 26

/** Reads the podium at rest. Offsets, not rectangles: the podium may still be springing into place. */
export function measure(column: HTMLElement): { spot: Spot; clear: () => void } {
  const part = (root: HTMLElement, key: string) => root.querySelector<HTMLElement>(`[data-k=${key}]`)!
  const [step, avatar, label, crown] = ['step', 'avatar', 'label', 'crown'].map((key) => part(column, key)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement]
  const middle = (node: HTMLElement) => node.offsetLeft + node.offsetWidth / 2
  const floor = step.offsetTop
  const columns = [...column.parentElement!.children].filter((node): node is HTMLElement => node instanceof HTMLElement && node !== column)
  const others = columns.map((node) => ({
    node: part(node, 'avatar'),
    x: middle(node) - middle(column),
    top: node.offsetTop - column.offsetTop - floor - LIFT,
  }))
  const [right, left] = others
  const place = (o: { x: number; top: number }) => ({ x: o.x, y: o.top })
  const words: Spot['words'] = right && left ? [place(right), place(left)]
    // One rival: both words over that head, one under the other.
    : right ? [{ x: right.x, y: right.top - 42 }, place(right)]
    : [{ x: 0, y: -230 }, { x: 0, y: -190 }]
  return {
    spot: {
      column,
      others,
      headY: avatar.offsetTop + avatar.offsetHeight / 2 - floor,
      // The rank and the score keep the upper half of the step.
      nameDrop: floor + step.offsetHeight - label.offsetHeight - 6 - label.offsetTop,
      words,
    },
    clear() {
      for (const node of [avatar, label, crown, step, ...others.map((o) => o.node)]) node.style.transform = ''
    },
  }
}
