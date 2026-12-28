import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.OneHandThumb })))

/** Milliseconds, on top of the podium's own animation. */
export const DURATION = 3800

export const oneHand: CelebrationDef = {
  sku: 'celebration-one-hand',
  name: 'كنت بلعب بإيد واحدة',
  note: 'والتانية كانت مربوطة طول الجيم.',
  active: 'الحبل جاهز. استنى تكسب!',
  duration: DURATION,
  sound: 'celebration-one-hand.mp3',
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
