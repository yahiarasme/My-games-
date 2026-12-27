// Small timing vocabulary for the entrance timelines. `u` values run 0 → 1.
export const TAU = Math.PI * 2
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
/** Progress of a move that starts at `a` and lasts `d` seconds. */
export const span = (t: number, a: number, d: number) => clamp((t - a) / d)
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export const out = (u: number) => 1 - (1 - u) ** 3
export const into = (u: number) => u * u * u
export const smooth = (u: number) => u * u * (3 - 2 * u)
/** There and back: 0 → 1 → 0. */
export const arc = (u: number) => Math.sin(Math.PI * u)
/** Arrives past 1 and settles. */
export const back = (u: number, over = 1.9) => 1 + (over + 1) * (u - 1) ** 3 + over * (u - 1) ** 2
/** Dips below 0 before leaving, then arrives past 1. */
export const wind = (u: number) => (u < 0.24 ? -0.13 * arc(u / 0.24) : back((u - 0.24) / 0.76))
/** A damped swing around 0, `s` seconds after the push. */
export const swing = (s: number, hz: number, decay: number) => (s <= 0 ? 0 : Math.sin(s * hz * TAU) * Math.exp(-s * decay))
/** 1 at the moment of a hit, gone shortly after. */
export const knock = (s: number, decay = 9) => (s < 0 ? 0 : Math.exp(-s * decay))
/** Stable noise in 0…1, so every phone draws the same scene. */
export const rnd = (i: number) => Math.abs(Math.sin(123.51 * i + 21.23) * 41972) % 1

/** Looks parts up once by `data-k`, then writes to them directly. React never renders a frame. */
export function rig(root: HTMLElement) {
  const parts = new Map<string, SVGElement & HTMLElement>()
  root.querySelectorAll<SVGElement & HTMLElement>('[data-k]').forEach((node) => parts.set(node.dataset.k!, node))
  const get = (key: string) => parts.get(key)!
  return {
    has: (key: string) => parts.has(key),
    get,
    /** SVG parts: move, then turn, then scale, around the part's own origin. */
    put(key: string, x: number, y: number, r = 0, sx = 1, sy = sx, skew = 0) {
      // A zero scale is not invertible in some browsers.
      const w = Math.abs(sx) < 0.001 ? 0.001 : sx
      const h = Math.abs(sy) < 0.001 ? 0.001 : sy
      get(key).setAttribute(
        'transform',
        `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${r.toFixed(2)})${skew ? ` skewX(${skew.toFixed(2)})` : ''} scale(${w.toFixed(4)} ${h.toFixed(4)})`,
      )
    },
    set: (key: string, name: string, value: string | number) => get(key).setAttribute(name, String(value)),
    show: (key: string, opacity: number) => (get(key).style.opacity = opacity.toFixed(3)),
    /** HTML parts. */
    css: (key: string, transform: string) => (get(key).style.transform = transform),
  }
}
