import { expect, it } from 'vitest'
import { podiumOf } from '@/lib/ranking'
import type { CelebrationEvent, PlayerView } from '@/lib/types'
import ibnBaladBeats from './ibn-balad/beats.json'
import kingBeats from './king/beats.json'
import knockoutBeats from './knockout/beats.json'
import { CELEBRATIONS, getCelebration, isCelebrationId } from './registry'
import { dueCelebrations, FRESH_MS, takeNew } from './queue'
import noPlayersBeats from './no-players/beats.json'
import oneHandBeats from './one-hand/beats.json'
import suiiiBeats from './suiii/beats.json'

const NOW = Date.parse('2026-12-28T12:00:30Z')
const event = (id: string, player: string, sku: string, ageMs = 1000): CelebrationEvent => ({
  id,
  player_id: player,
  sku,
  at: new Date(NOW - ageMs).toISOString(),
})
const snap = (phase: string, celebrations: CelebrationEvent[] | null | undefined, players = ['a', 'b']) =>
  ({
    room: { phase },
    players: players.map((id) => ({ id })),
    celebrations,
    server_now: new Date(NOW).toISOString(),
  }) as unknown as Parameters<typeof dueCelebrations>[0]

it('has the six celebrations, each with everything the shop and the runner need', () => {
  expect(CELEBRATIONS.map((c) => c.sku)).toEqual([
    'celebration-no-players', 'celebration-suiii', 'celebration-king',
    'celebration-one-hand', 'celebration-ibn-balad', 'celebration-knockout',
  ])
  for (const c of CELEBRATIONS) {
    // Part of the podium's own animation, not a show of its own.
    expect(c.duration).toBeLessThanOrEqual(4000)
    expect(c.still * 1000).toBeLessThan(c.duration)
    expect(c.sound).toBe(c.sku + '.mp3')
    expect(c.name.length).toBeGreaterThan(0)
    expect(c.note.endsWith('.')).toBe(true)
  }
  expect(new Set(CELEBRATIONS.map((c) => c.sku)).size).toBe(6)
})

it('looks a celebration up by SKU and tells a celebration from anything else', () => {
  expect(getCelebration('celebration-king')?.name).toBe('الملك وصل')
  expect(getCelebration('frame-tea')).toBeUndefined()
  expect(getCelebration(null)).toBeUndefined()
  // A show newer than this tab: not playable, but never taken for a frame either.
  expect(getCelebration('celebration-next-year')).toBeUndefined()
  expect(isCelebrationId('celebration-next-year')).toBe(true)
  expect(isCelebrationId('frame-tea')).toBe(false)
  expect(isCelebrationId(undefined)).toBe(false)
})

it('keeps every beat of every celebration in order and inside it', () => {
  const beats: Record<string, (number | number[])[]> = {
    'celebration-no-players': Object.values(noPlayersBeats),
    'celebration-suiii': Object.values(suiiiBeats),
    'celebration-king': Object.values(kingBeats),
    'celebration-one-hand': Object.values(oneHandBeats),
    'celebration-ibn-balad': Object.values(ibnBaladBeats),
    'celebration-knockout': Object.values(knockoutBeats),
  }
  for (const c of CELEBRATIONS) {
    const times = beats[c.sku]!.flat()
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(Math.max(...times) * 1000).toBeLessThan(c.duration)
  }
})

it('puts exactly three players on the podium, whatever the ties', () => {
  const player = (id: string, score: number) => ({ id, score }) as PlayerView
  const tied = ['a', 'b', 'c', 'd'].map((id) => player(id, 50))
  expect(podiumOf(tied).map((p) => p.id)).toEqual(['a', 'b', 'c'])
  expect(podiumOf([player('a', 10), player('b', 30)]).map((p) => [p.id, p.rank])).toEqual([['b', 1], ['a', 2]])
})

it('plays only what a settled, fresh match names, for players still in the room', () => {
  const win = event('r:1:a', 'a', 'celebration-king')
  expect(dueCelebrations(snap('FINISHED', [win]))).toEqual([win])
  // Not at the end of a question, not in the lobby, not for a game that was abandoned.
  for (const phase of ['LOBBY', 'ANSWERING', 'REVEAL', 'ROUND_RESULTS', 'ABANDONED', 'EXPIRED']) {
    expect(dueCelebrations(snap(phase, [win]))).toEqual([])
  }
  expect(dueCelebrations(snap('FINISHED', null))).toEqual([])
  expect(dueCelebrations(snap('FINISHED', undefined))).toEqual([])
  expect(dueCelebrations(snap('FINISHED', []))).toEqual([])
})

it('drops a stale match, a winner who left and a show it does not know', () => {
  const old = event('r:1:a', 'a', 'celebration-king', FRESH_MS + 1)
  expect(dueCelebrations(snap('FINISHED', [old]))).toEqual([])
  const gone = event('r:1:z', 'z', 'celebration-king')
  expect(dueCelebrations(snap('FINISHED', [gone]))).toEqual([])
  const strange = event('r:1:b', 'b', 'celebration-next-year')
  expect(dueCelebrations(snap('FINISHED', [strange]))).toEqual([])
})

it('keeps tied winners in the order the server gave, never sorted by the client', () => {
  const a = event('r:1:b', 'b', 'celebration-suiii')
  const b = event('r:1:a', 'a', 'celebration-no-players')
  expect(dueCelebrations(snap('FINISHED', [a, b])).map((e) => e.id)).toEqual(['r:1:b', 'r:1:a'])
})

it('takes an event once, however often the same snapshot arrives', () => {
  const taken = new Set<string>()
  const seen = new Set<string>()
  const firstSeen = (id: string) => (seen.has(id) ? false : (seen.add(id), true))
  const first = event('r:1:a', 'a', 'celebration-king')
  expect(takeNew([first], taken, firstSeen)).toEqual([first])
  // The same event again from realtime, and again from a poll
  expect(takeNew([first], taken, firstSeen)).toEqual([])
  expect(takeNew([first, first], taken, firstSeen)).toEqual([])
  // A tab that reloaded has a fresh memory in React but still remembers in the session
  expect(takeNew([first], new Set(), firstSeen)).toEqual([])
  // Play again: a new match session makes a new id and a new show
  const second = event('r:2:a', 'a', 'celebration-king')
  expect(takeNew([first, second], taken, firstSeen)).toEqual([second])
})
