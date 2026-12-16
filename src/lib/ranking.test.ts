import { expect, it } from 'vitest'
import { rankPlayers } from './ranking'

const p = (id: string, score: number) => ({ id, display_name: id, avatar: '🦊', role: 'player' as const, score })

it('ties share a rank and the next rank skips', () => {
  expect(rankPlayers([p('a', 1), p('b', 3), p('c', 3), p('d', 0)]).map((x) => [x.id, x.rank])).toEqual([
    ['b', 1],
    ['c', 1],
    ['a', 3],
    ['d', 4],
  ])
})
