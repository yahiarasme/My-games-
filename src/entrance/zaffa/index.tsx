import { lazy, Suspense } from 'react'
import type { EntranceDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.ZaffaThumb })))
const Badge = lazy(() => import('./art').then((m) => ({ default: m.TablaBadge })))

export const zaffa: EntranceDef = {
  sku: 'entrance-zaffa',
  note: 'الشلة كلها هتعرف إنك وصلت.',
  badge: 'دخلة الزفّة البلدي',
  active: 'الزفّة البلدي مستنياك!',
  duration: 5500,
  sound: 'entrance-zaffa.mp3',
  previewBox: 'h-80',
  load: () => import('./Zaffa'),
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
  badgeClass: 'bg-[#e4312b]',
}
