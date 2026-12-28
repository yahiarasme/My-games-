import { lazy, Suspense } from 'react'
import { withFont } from '@/entrance/lettering'
import type { CelebrationDef } from '../types'

const Thumb = lazy(() => import('./art').then((m) => ({ default: m.NoPlayersThumb })))

/** Milliseconds, on top of the podium's own animation. */
export const DURATION = 3700

export const noPlayers: CelebrationDef = {
  sku: 'celebration-no-players',
  name: 'مفيش لعيبة',
  note: 'كنت فاكر إننا هنلعب بجد.',
  active: 'القهوة جاهزة. استنى تكسب!',
  duration: DURATION,
  sound: 'celebration-no-players.mp3',
  still: 3.1,
  load: () => withFont(import('./scene').then((m) => m.scene), '400 40px Rakkas'),
  // The box keeps its size while the drawing loads.
  Thumb: ({ size = 88 }) => (
    <span className="block" style={{ width: size, height: size }}>
      <Suspense>
        <Thumb />
      </Suspense>
    </span>
  ),
}
