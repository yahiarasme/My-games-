import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.KingThumb })))

/** Milliseconds, on top of the podium's own animation. */
export const DURATION = 3700

export const king: CelebrationDef = {
  sku: 'celebration-king',
  name: 'الملك وصل',
  note: 'العرش مستني صاحبه.',
  active: 'العرش جاهز. استنى تكسب!',
  duration: DURATION,
  sound: 'celebration-king.mp3',
  still: 2.9,
  load: () => withFont(import('./scene').then((m) => m.scene), '400 40px Rakkas'),
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
