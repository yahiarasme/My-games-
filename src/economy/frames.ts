/**
 * Central catalog of avatar frames: ids, names, prices and artwork.
 * Screens and logic read only this file, so swapping placeholder rings for final
 * artwork means editing an `art` entry here and nothing else. See docs/economy/frames.md.
 * Prices are the approved catalog values from docs/economy/rules.md (static 75, moving 200).
 */
export type FrameId = string

/** Artwork is independent of the avatar: a CSS placeholder ring or a transparent image layer. */
export type FrameArt =
  | { type: 'css'; variant: string }
  | {
      type: 'image'
      /** Transparent SVG or WebP, served from /public/frames. Animated WebP/SVG play natively. */
      src: string
      /** Optional still used when the user prefers reduced motion. */
      still?: string
    }

export interface FrameItem {
  id: FrameId
  name: string
  price: number
  kind: 'static' | 'moving'
  art: FrameArt
}

export const FRAMES: readonly FrameItem[] = [
  { id: 'frame-tea', name: 'إطار الشاي', price: 75, kind: 'static', art: { type: 'css', variant: 'tea' } },
  { id: 'frame-nile', name: 'إطار النيل', price: 75, kind: 'static', art: { type: 'css', variant: 'nile' } },
  { id: 'frame-falafel', name: 'إطار الطعمية', price: 75, kind: 'static', art: { type: 'css', variant: 'falafel' } },
  { id: 'frame-lantern', name: 'إطار الفانوس', price: 75, kind: 'static', art: { type: 'css', variant: 'lantern' } },
  { id: 'frame-sun', name: 'إطار الشمس', price: 200, kind: 'moving', art: { type: 'css', variant: 'sun' } },
  { id: 'frame-spark', name: 'إطار الشرارة', price: 200, kind: 'moving', art: { type: 'css', variant: 'spark' } },
]

const BY_ID = new Map(FRAMES.map(f => [f.id, f]))

export function getFrame(id: FrameId | null | undefined): FrameItem | undefined {
  return id ? BY_ID.get(id) : undefined
}

/** Frame canvas is the avatar diameter times this; the avatar sits in the transparent center. */
export const FRAME_SCALE = 1.3
