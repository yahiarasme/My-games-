import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.SuiiiThumb })))

/** Milliseconds, on top of the podium's own animation. */
export const DURATION = 3300

export const suiii: CelebrationDef = {
  sku: 'celebration-suiii',
  name: 'SUIIII',
  note: 'الاستاد كله حافظ الاحتفال.',
  active: 'الاستاد جاهز. استنى تكسب!',
  duration: DURATION,
  sound: 'celebration-suiii.mp3',
  still: 2.5,
  load: () => withFont(import('./scene').then((m) => m.scene), '400 40px Rakkas'),
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
