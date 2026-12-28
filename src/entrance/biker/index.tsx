import { lazy, Suspense } from 'react'
import { withFont } from '../lettering'
import type { EntranceDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.BikerThumb })))
const Badge = lazy(() => import('./art').then((m) => ({ default: m.BikerBadge })))

export const biker: EntranceDef = {
  sku: 'entrance-biker',
  note: 'وسّع كده عشان الفرامل بايظة.',
  badge: 'دخلة عريس الجنة',
  active: 'الموتوسيكل سخن ومستنيك!',
  duration: 6000,
  sound: 'entrance-biker.mp3',
  load: () => withFont(import('./Biker'), '700 40px Lemonada'),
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
  badgeClass: 'bg-[#8ef0ff]',
}
