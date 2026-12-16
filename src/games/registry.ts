import type { GameTypeId } from '@/lib/types'

export interface GameMeta {
  id: GameTypeId
  name: string
  tagline: string
  /** Text/background accent; never the only way the game is identified. */
  accent: string
  emoji: string
  available: boolean
}

/** Adding a game = one entry here + a rule module on the server + its UI folder. */
export const GAMES: GameMeta[] = [
  {
    id: 'closest',
    name: 'الأقرب صح',
    tagline: 'خمّن الرقم. الأقرب للإجابة يكسب.',
    accent: 'var(--color-blue)',
    emoji: '🎯',
    available: true,
  },
  {
    id: 'unique_answer',
    name: 'المتكرر غلط',
    tagline: 'جاوب صح، بس بإجابة ما حدّ غيرك قالها.',
    accent: 'var(--color-purple)',
    emoji: '🦄',
    available: false,
  },
  {
    id: 'majority',
    name: 'الأغلبية تكسب',
    tagline: 'لا إجابة صحيحة. توقّع رأي الأغلبية.',
    accent: 'var(--color-reward)',
    emoji: '🗳️',
    available: false,
  },
]

export const gameMeta = (id: GameTypeId) => GAMES.find((g) => g.id === id) ?? GAMES[0]
