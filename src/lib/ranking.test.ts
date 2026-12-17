import { expect, it } from 'vitest'
import { rankPlayers, roundRanking } from './ranking'

const p = (id: string, score: number) => ({ id, display_name: id, avatar: '🦊', role: 'player' as const, score })

it('ties share a rank and the next rank skips', () => {
  expect(rankPlayers([p('a', 1), p('b', 3), p('c', 3), p('d', 0)]).map((x) => [x.id, x.rank])).toEqual([
    ['b', 1],
    ['c', 1],
    ['a', 3],
    ['d', 4],
  ])
})

it('reconstructs ranks across a wager, ties and spectators without changing totals', () => {
  const players = [p('a', 5), p('b', 25), p('c', 15), p('d', 15)]
  const { before, after, moves } = roundRanking(players, { a: -20, b: 20, c: 0 })
  expect(before.map(x => x.id)).toEqual(['a', 'c', 'd', 'b'])
  expect(after.map(x => x.rank)).toEqual([1, 2, 2, 4])
  expect([...moves.values()]).toEqual([3, 0, 0, -3])
  expect(players[0].score).toBe(5)
})
