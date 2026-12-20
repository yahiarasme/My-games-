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
    tagline: 'الأقرب صح (تاريخ، ديني، معلومات عامة). خمّن الرقم وأقرب واحد يكسب. فيه أسئلة صعبة وسهلة، هتستمتع بيها جدًا.',
    accent: 'var(--color-blue)',
    emoji: '🎯',
    available: true,
  },
  {
    id: 'unique_answer',
    name: 'المتكرر غلط',
    tagline: 'المتكرر غلط (ديني، تاريخي، معلومات عامة). فيه أسئلة صعبة وسهلة. هتستمتع بيها جدًا.',
    accent: 'var(--color-purple)',
    emoji: '🦄',
    available: true,
  },
  {
    id: 'majority',
    name: 'امشي مع الأغلبية',
    tagline: 'امشي مع الأغلبية: مش المهم إنت شايف إيه، المهم الشلة هتختار إيه. اتوقّع صح وهتستمتع جدًا.',
    accent: 'var(--color-reward)',
    emoji: '🗳️',
    // In testing: only testers can host it (server-side). Public once the owner says go.
    available: false,
  },
]

export const gameMeta = (id: GameTypeId) => GAMES.find((g) => g.id === id) ?? GAMES[0]
