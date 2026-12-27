import { lazy, Suspense } from 'react'
import type { EntranceDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.TuktukThumb })))
const Badge = lazy(() => import('./art').then((m) => ({ default: m.TuktukBadge })))

export const TUKTUK = 'entrance-tuktuk'

export const tuktuk: EntranceDef = {
  sku: TUKTUK,
  note: 'كله يوسّع، إنت داخل.',
  badge: 'دخلة التوكتوك',
  active: 'دخلة التوكتوك شغّالة!',
  duration: 5150,
  sound: 'entrance-tuktuk.mp3',
  previewBox: 'h-80',
  load: () => import('./Tuktuk'),
  // The box keeps its size while the drawing loads.
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
  Badge: () => (
    <Suspense>
      <Badge />
    </Suspense>
  ),
  badgeClass: 'bg-reward',
}
