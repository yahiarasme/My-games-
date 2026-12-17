import { expect, it } from 'vitest'
import { finalLine, scoreLine, waitingLine } from './banter'
import type { PlayerView, RevealResult } from './types'

const players = (...scores: number[]): PlayerView[] => scores.map((score, i) => ({
  id: String(i), display_name: ['هند', 'عمر', 'سارة'][i] ?? 'لاعب', score, role: 'player', avatar: 'tea',
}))
const rows = (...points: number[]): RevealResult[] => points.map((n, i) => ({
  player_id: String(i), points: n, point_pick: 1, answer: String(i), value: i, distance: null,
}))
const round = (results: RevealResult[], is_final = false) => ({
  reveal: { results, numeric_target: null }, is_final, round_number: 1,
})

it('names the last player only from complete eligible live data', () => {
  const live_answers = [{ player_id: '0', answer: 'ب' }, { player_id: '1', answer: 'ج' }]
  const progress = { submitted_count: 2, eligible_count: 3, round_number: 1, live_answers }
  expect(waitingLine(progress, players(0, 0, 0), 'r')).toContain('سارة')
  expect(waitingLine(progress, players(0, 0, 0, 0), 'r')).not.toContain('سارة')
  expect(waitingLine({ ...progress, live_answers: undefined }, players(0, 0, 0), 'r')).not.toContain('سارة')
})

it('does not claim everybody missed on a timeout, pending review or zero stake', () => {
  const roster = players(0, 0)
  const results = rows(0, 0)
  expect(scoreLine(round(results), roster, '0', 'r')).toBeTruthy()
  expect(scoreLine(round(results, true), roster, '0', 'r')).toBeNull()
  results[0].status = 'unknown'
  expect(scoreLine(round(results), roster, '0', 'r')).toBeNull()
  results[0].status = 'none'
  results[0].answer = null
  expect(scoreLine(round(results), roster, '0', 'r')).toBeNull()
})

it('uses reviewed points and rotates the room phrase across questions', () => {
  const r = round(rows(0, 0, 0))
  const phrase = scoreLine(r, players(0, 0, 0), '0', 'r')
  expect(scoreLine(r, players(0, 0, 0), '1', 'r')).toBe(phrase)
  expect(scoreLine({ ...r, round_number: 2 }, players(0, 0, 0), '0', 'r')).not.toBe(phrase)
  expect(scoreLine(round(rows(1, 0, 0)), players(1, 0, 0), '0', 'r')).not.toBe(phrase)
})

it('only tells the player who lost their wager about losing twenty', () => {
  const r = round(rows(-20, 0, 20), true)
  const roster = players(10, 0, 25)
  expect(scoreLine(r, roster, '0', 'r')).toContain('العشرين')
  expect(scoreLine(r, roster, '1', 'r')).not.toContain('العشرين')
})

it('distinguishes ties, practice and three consecutive wins', () => {
  const final = (scores: number[], previous: string[]) => finalLine(players(...scores), 'r', 3, previous)
  expect(final([1, 1], ['0', '0']).winner).toBe('')
  expect(final([1], ['0', '0']).winner).toBe('')
  expect(final([2, 1], ['0', '0']).text).not.toBe(final([2, 1], ['1', '0']).text)
  expect(final([2, 1], ['0', '0']).winner).toBe('0')
})
