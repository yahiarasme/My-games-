/**
 * Central catalog of avatar frames: ids, names, prices and artwork.
 * Both price tiers use continuous motion in the local design preview.
 */
export type FrameId = string

/** Artwork is independent of the avatar: a transparent image layer. */
export type FrameArt =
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
  { id: 'frame-tea', name: 'إطار الشاي', price: 75, kind: 'moving', art: { type: 'image', src: '/frames/frame-tea.webp' } },
  { id: 'frame-nile', name: 'إطار النيل', price: 75, kind: 'moving', art: { type: 'image', src: '/frames/frame-nile.webp' } },
  { id: 'frame-falafel', name: 'إطار الطعمية', price: 75, kind: 'moving', art: { type: 'image', src: '/frames/frame-falafel.webp' } },
  { id: 'frame-lantern', name: 'إطار الفانوس', price: 75, kind: 'moving', art: { type: 'image', src: '/frames/frame-lantern.webp' } },
  { id: 'frame-sun', name: 'إطار الشمس', price: 200, kind: 'moving', art: { type: 'image', src: '/frames/frame-sun.webp' } },
  { id: 'frame-spark', name: 'إطار الشرارة', price: 200, kind: 'moving', art: { type: 'image', src: '/frames/frame-spark.webp' } },
]

const BY_ID = new Map(FRAMES.map(f => [f.id, f]))

export function getFrame(id: FrameId | null | undefined): FrameItem | undefined {
  return id ? BY_ID.get(id) : undefined
}

/** Frame canvas is the avatar diameter times this; the avatar sits in the transparent center. */
export const FRAME_SCALE = 1.3
