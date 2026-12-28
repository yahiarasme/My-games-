import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.IbnBaladThumb })))

/** Milliseconds, on top of the podium's own animation. */
export const DURATION = 3800

export const ibnBalad: CelebrationDef = {
  sku: 'celebration-ibn-balad',
  name: 'ابن البلد',
  note: 'الشارع كله شايلك على الأعناق.',
  active: 'الشارع جاهز. استنى تكسب!',
  duration: DURATION,
  sound: 'celebration-ibn-balad.mp3',
  still: 2.96,
  load: () => withFont(import('./scene').then((m) => m.scene), '400 40px Rakkas'),
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
