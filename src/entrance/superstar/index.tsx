import { lazy, Suspense } from 'react'
import { withFont } from '../lettering'
import type { EntranceDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.SuperstarThumb })))
const Badge = lazy(() => import('./art').then((m) => ({ default: m.SuperstarBadge })))

export const superstar: EntranceDef = {
  sku: 'entrance-superstar',
  note: 'الشلة كلها كومبارس وإنت البطل.',
  badge: 'دخلة نجم الشباك',
  active: 'الكاميرات مستنياك يا نجم!',
  duration: 5900,
  sound: 'entrance-superstar.mp3',
  load: () => withFont(import('./Superstar'), '400 40px Rakkas'),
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
  badgeClass: 'bg-[#96143a]',
}
