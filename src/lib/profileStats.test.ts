import { expect, it } from 'vitest'
import { earnedBadges, evaluateTracks, favoriteGame, gameBreakdown, gameWinRate, matchCount, newlyEarned, nextUp, playerTitle, TOTAL_BADGES, TRACKS, winRate, type ProfileStats } from './profileStats'

const empty: ProfileStats = {
  matches: 0, wins: 0, podiums: 0, best_score: 0, total_score: 0,
  biggest_room: 0, best_win_streak: 0, last_played_at: null, by_game: [],
}
const track = (s: Partial<ProfileStats>, id: string) => evaluateTracks({ ...empty, ...s }).find(t => t.id === id)!

it('a new player has nothing earned, a zero win rate and a starter title', () => {
  const tracks = evaluateTracks(empty)
  expect(tracks.every(t => t.tier === 0 && t.ratio === 0)).toBe(true)
  expect(earnedBadges(tracks)).toEqual([])
  expect(winRate(empty)).toBe(0)
  expect(playerTitle(tracks)).toBe('لسه بادئ')
  expect(nextUp(tracks)?.nudge).toBe('خلّص ماتش واحد للآخر')
})

it('tiers unlock exactly at each threshold and stop at diamond', () => {
  expect(track({ matches: 9 }, 'matches')).toMatchObject({ tier: 1, target: 10 })
  expect(track({ matches: 10 }, 'matches')).toMatchObject({ tier: 2, target: 25 })
  expect(track({ matches: 400 }, 'matches')).toMatchObject({ tier: 4, target: null, ratio: 1, nudge: null })
  expect(earnedBadges(evaluateTracks({ ...empty, matches: 25 }))).toEqual(['matches:1', 'matches:2', 'matches:3'])
})

it('cumulative tracks count what is left; record tracks restate the goal', () => {
  expect(track({ wins: 3 }, 'wins').nudge).toBe('فاضلك تكسب ماتشين')
  expect(track({ best_win_streak: 2 }, 'streak').nudge).toBe('اكسب 3 ماتشات ورا بعض')
})

it('next up is the closest unfinished tier and the title is the highest tier', () => {
  const tracks = evaluateTracks({ ...empty, matches: 9, wins: 5, podiums: 1 })
  expect(nextUp(tracks)?.id).toBe('matches')
  expect(playerTitle(tracks)).toBe('الكسّيب · فضة')
})

it('only new badges are celebrated, highest tier first', () => {
  expect(newlyEarned(['wins:1'], ['wins:1', 'matches:1', 'wins:2'])).toEqual(['wins:2', 'matches:1'])
  expect(newlyEarned(['wins:1'], ['wins:1'])).toEqual([])
})

it('Egyptian counting and totals', () => {
  expect([1, 2, 5, 15].map(matchCount)).toEqual(['ماتش واحد', 'ماتشين', '5 ماتشات', '15 ماتش'])
  expect(TOTAL_BADGES).toBe(20)
  expect(new Set(TRACKS.map(t => t.id)).size).toBe(TRACKS.length)
  expect(winRate({ ...empty, matches: 3, wins: 1 })).toBe(33)
})

it('per-game rows: most played first, unplayed available games after, favorite only with a clear lead', () => {
  const games = [{ id: 'closest', available: true }, { id: 'unique_answer', available: true }, { id: 'majority', available: false }]
  const one = { ...empty, by_game: [{ game_type: 'closest', matches: 3, wins: 1 }] }
  expect(gameBreakdown(one, games)).toEqual([
    { id: 'closest', stats: { game_type: 'closest', matches: 3, wins: 1, podiums: 0, best_score: 0, avg_score: 0 }, favorite: false },
    { id: 'unique_answer', stats: null, favorite: false },
  ])
  const two = { ...empty, by_game: [
    { game_type: 'closest', matches: 2, wins: 1, podiums: 2, best_score: 9, avg_score: 6 },
    { game_type: 'unique_answer', matches: 5, wins: 0, podiums: 1, best_score: 4, avg_score: 2 }] }
  expect(gameBreakdown(two, games).map(r => [r.id, r.favorite])).toEqual([['unique_answer', true], ['closest', false]])
  expect(favoriteGame({ ...two, by_game: two.by_game.map(g => ({ ...g, matches: 3 })) })).toBeNull()
  expect(gameWinRate({ matches: 3, wins: 1 })).toBe(33)
  expect(gameWinRate({ matches: 0, wins: 0 })).toBe(0)
})
