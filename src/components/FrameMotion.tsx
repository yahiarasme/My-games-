import { useEffect, useState, useSyncExternalStore } from 'react'
import { FrameDetails } from './FrameDetails'
import { FRAME_PARTS } from './frameParts'

const SIZE = 512
const percent = (value: number) => `${value * 100}%`
const sheetOf = (src: string) => src.replace(/\.webp$/, '-parts.webp')

const query = '(prefers-reduced-motion: reduce)'
function subscribe(listener: () => void) {
  const media = matchMedia(query)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => true)

const decoded = new Set<string>()

/** The sheet for a frame once it can be painted. Until then the plain drawing stays, so no frame shows with holes. */
export function useFrameSheet(id: string | undefined, src: string | undefined, wanted: boolean): string | null {
  const sheet = wanted && id && src && FRAME_PARTS[id] ? sheetOf(src) : null
  const [, loaded] = useState(0)
  useEffect(() => {
    if (!sheet || decoded.has(sheet)) return
    let live = true
    const image = new Image()
    image.src = sheet
    image.decode().then(() => {
      decoded.add(sheet)
      if (live) loaded(n => n + 1)
    }, () => {}) // A missing sheet just leaves the still drawing.
    return () => { live = false }
  }, [sheet])
  return sheet && decoded.has(sheet) ? sheet : null
}

/** The frame redrawn from its pieces, each moving in its own way. The motion lives in frameMotion.css. */
export function FrameMotion({ id, sheet }: { id: string; sheet: string }) {
  const cut = FRAME_PARTS[id]
  if (!cut) return null
  const backgroundImage = `url(${sheet})`
  return <>
    {id === 'frame-sun' && <i className="frame-rays" />}
    <i className="frame-base" style={{ backgroundImage, backgroundSize: `100% ${percent(cut.height / SIZE)}` }} />
    {cut.parts.map(([name, x, y, w, h, sx, sy, px, py]) => (
      <i key={name} className={`frame-part fp-${name.replace(/-(l|r|\d)$/, '')} fp-${name}`} style={{
        left: percent(x / SIZE), top: percent(y / SIZE), width: percent(w / SIZE), height: percent(h / SIZE),
        backgroundImage,
        backgroundSize: `${percent(SIZE / w)} ${percent(cut.height / h)}`,
        backgroundPosition: `${percent(sx / (SIZE - w))} ${percent(sy / (cut.height - h))}`,
        transformOrigin: `${percent((px - x) / w)} ${percent((py - y) / h)}`,
      }} />
    ))}
    <FrameDetails id={id} />
  </>
}
