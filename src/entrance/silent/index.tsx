import { lazy, Suspense } from 'react'
import type { EntranceDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.SilentThumb })))
const Badge = lazy(() => import('./art').then((m) => ({ default: m.ShadesBadge })))

export const silent: EntranceDef = {
  sku: 'entrance-silent',
  note: 'الهيبة مش محتاجة دوشة.',
  badge: 'دخلة في صمت',
  active: 'تمام يا كبير. من غير ولا كلمة.',
  duration: 5000,
  sound: 'entrance-silent.mp3',
  previewBox: 'h-80',
  load: () => import('./Silent'),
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
  badgeClass: 'bg-[#2a2156]',
}
