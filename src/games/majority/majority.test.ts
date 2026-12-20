import { expect, it } from 'vitest'
import type { RevealResult } from '@/lib/types'
import { majorityRound } from './majority'

const answered = (n: number) => Array.from({ length: n }, (_, i) => ({ player_id: String(i), answer: 'x' })) as RevealResult[]

it('a clear majority wins; bars sort by votes and keep the round order between equals', () => {
  const r = majorityRound([{ text: 'أ', votes: 1 }, { text: 'ب', votes: 3 }, { text: 'ج', votes: 1 }, { text: 'د', votes: 0 }], answered(5))
  expect(r.bars.map(b => b.text)).toEqual(['ب', 'أ', 'ج', 'د'])
  expect(r.bars.filter(b => b.winner).map(b => b.text)).toEqual(['ب'])
  expect(r.kind).toBe('normal')
  expect(r.total).toBe(5)
})

it('tied leaders with 2+ votes all win', () => {
  const r = majorityRound([{ text: 'أ', votes: 2 }, { text: 'ب', votes: 2 }, { text: 'ج', votes: 1 }], answered(5))
  expect(r.bars.filter(b => b.winner).map(b => b.text)).toEqual(['أ', 'ب'])
})

it('one vote never wins: everyone alone', () => {
  const r = majorityRound([{ text: 'أ', votes: 1 }, { text: 'ب', votes: 1 }], answered(2))
  expect(r.bars.some(b => b.winner)).toBe(false)
  expect(r.kind).toBe('all_alone')
})

it('everyone on one option is unanimous; nobody answering shows no banner', () => {
  expect(majorityRound([{ text: 'أ', votes: 3 }, { text: 'ب', votes: 0 }], answered(3)).kind).toBe('unanimous')
  expect(majorityRound([{ text: 'أ', votes: 0 }], []).kind).toBe('normal')
})
