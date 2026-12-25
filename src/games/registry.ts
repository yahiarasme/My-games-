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
    available: true,
  },
  {
    id: 'common',
    name: 'طلّع المشترك',
    tagline: 'طلّع المشترك: كام كلمة قدامك، والمطلوب تلاقي الحاجة اللي بينهم كلهم. اللي يلحقها يكسب.',
    accent: 'var(--color-success)',
    emoji: '🧩',
    available: true,
  },
  {
    id: 'who_am_i',
    name: 'أنا مين؟',
    tagline: 'اعرف الشخصية من أقل عدد تلميحات. كل تلميح بتفتحه بيقلّل قيمة السؤال، وفي الآخر سؤال حسم بـ٥ نقاط.',
    accent: 'var(--color-reward)',
    emoji: '🕵️',
    available: false,
  },
]

export const gameMeta = (id: GameTypeId) => GAMES.find((g) => g.id === id) ?? GAMES[0]
