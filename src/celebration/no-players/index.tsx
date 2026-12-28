import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.NoPlayersThumb })))

export const noPlayers: CelebrationDef = {
  sku: 'celebration-no-players',
  name: 'مفيش لعيبة',
  note: 'كنت فاكر إننا هنلعب بجد.',
  active: 'القهوة جاهزة. استنى تكسب!',
  duration: 6000,
  reveal: 5.6,
  sounds: ['celebration-no-players.mp3'],
  still: 4.9,
  load: () => withFont(import('./NoPlayers'), '400 40px Rakkas'),
  // The box keeps its size while the drawing loads.
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
