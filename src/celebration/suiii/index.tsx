import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.SuiiiThumb })))

export const suiii: CelebrationDef = {
  sku: 'celebration-suiii',
  name: 'SUIIII',
  note: 'الاستاد كله حافظ الاحتفال.',
  active: 'الاستاد جاهز. استنى تكسب!',
  duration: 6000,
  reveal: 5.56,
  sounds: ['celebration-suiii.mp3'],
  still: 4.45,
  load: () => withFont(import('./Suiii'), '400 40px Rakkas'),
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
