import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.KingThumb })))

export const king: CelebrationDef = {
  sku: 'celebration-king',
  name: 'الملك وصل',
  note: 'العرش مستني صاحبه.',
  active: 'العرش جاهز. استنى تكسب!',
  duration: 6000,
  reveal: 5.52,
  sounds: ['celebration-king.mp3'],
  still: 4.5,
  load: () => withFont(import('./King'), '400 40px Rakkas'),
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
