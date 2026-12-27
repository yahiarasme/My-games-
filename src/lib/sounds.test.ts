import { afterEach, expect, it, vi } from 'vitest'
import { clips, RoomAudio, reactionCue, screenCue, soundPreference } from './sounds'
import type { AnswerReaction, Phase, RoomSnapshot } from './types'

afterEach(() => vi.unstubAllGlobals())

it('keeps host and guest choices separate, including when storage is unavailable', () => {
  vi.stubGlobal('localStorage', { getItem: () => null })
  const host = soundPreference(true)
  const guest = soundPreference(false)
  expect(host.enabled).toBe(true)
  expect(guest.enabled).toBe(false)
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === host.key ? 'off' : 'on' })
  expect(soundPreference(true).enabled).toBe(false)
  expect(soundPreference(false).enabled).toBe(true)
  vi.stubGlobal('localStorage', { getItem: () => { throw Error() } })
  expect(soundPreference(false).enabled).toBe(false)
})

it('keeps the lobby, answer review and stake selection quiet', () => {
  const cue = (phase: Phase, stage = 'stake', scores = false) => screenCue({
    room: { phase }, wager: { stage }, round: { showing_scores: scores },
  } as RoomSnapshot)
  expect(cue('LOBBY')).toBeUndefined()
  expect(cue('ANSWERING')).toBe('question')
  expect(cue('REVEAL')).toBeUndefined()
  expect(cue('REVEAL', '', true)).toBeUndefined()
  expect(cue('WAGER', 'vote')).toBe('decider')
  expect(cue('WAGER')).toBeUndefined()
  expect(cue('FINISHED')).toBe('winner')
})

it('uses the local competition rank, including tied totals and negative wagers', () => {
  const cue = (player_id: string, scores: number[], points: number[]) => screenCue({
    room: { phase: 'REVEAL' }, me: { player_id },
    players: scores.map((score, i) => ({ id: String(i), score })),
    round: { showing_scores: true, reveal: { results: points.map((gain, i) => ({
      player_id: String(i), points: gain,
    })) } },
  } as RoomSnapshot)
  // Before: 10, 8, 3. After: 11, 12, 5. Even a positive gain can mean a drop.
  expect(cue('0', [11, 12, 5], [1, 4, 2])).toBe('rank-down')
  expect(cue('1', [11, 12, 5], [1, 4, 2])).toBe('rank-up')
  expect(cue('2', [11, 12, 5], [1, 4, 2])).toBeUndefined()
  expect(cue('0', [5, 5], [-20, 0])).toBeUndefined()
  expect(cue('1', [5, 5], [-20, 0])).toBe('rank-up')
  expect(cue('0', [4, 5], [-20, 0])).toBe('rank-down')
  expect(cue('0', [5], [5])).toBeUndefined()
  expect(cue('missing', [1, 2], [1, 2])).toBeUndefined()
  expect(clips).not.toContain('scores')
})

it('loads once, stops the previous cue, skips hidden playback and preserves the deadline ending', async () => {
  const start = vi.fn()
  const stop = vi.fn()
  const close = vi.fn(async () => {})
  class Audio {
    state = 'running'
    decodeAudioData = async () => ({ duration: 5 })
    createBufferSource = () => ({ connect: vi.fn(), start, stop })
    close = close
  }
  const fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }))
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('window', { AudioContext: Audio })
  vi.stubGlobal('AudioContext', Audio)
  vi.stubGlobal('document', { hidden: false })
  const audio = new RoomAudio()
  audio.unlock()
  audio.unlock()
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(fetch).toHaveBeenCalledTimes(clips.length)
  audio.play('countdown', 2)
  expect(start).toHaveBeenCalledWith(0, 2)
  audio.play('time-up')
  audio.stop(true)
  expect(stop).toHaveBeenCalledTimes(1)
  vi.stubGlobal('document', { hidden: true })
  audio.play('winner')
  expect(start).toHaveBeenCalledTimes(2)
  audio.dispose()
  expect(stop).toHaveBeenCalledTimes(2)
  expect(close).toHaveBeenCalledOnce()
})

it.each(['chicken', 'donkey', 'croc', 'cat', 'frog', 'rooster'] as const)('plays %s once on a new reaction', kind => {
  const row = (kind: AnswerReaction['kind']) => [{
    player_id: 'a', answer: 'x', points: 1, point_pick: 1, value: null, distance: null, reactions: [{ kind, total: 1, mine: true }],
  }]
  const base = [{ ...row('pro')[0], reactions: [] }]
  expect(reactionCue(base, row(kind))).toBe(`reaction-${kind}`)
  expect(reactionCue(row(kind), row(kind))).toBeUndefined()
  expect(reactionCue(row(kind), base)).toBeUndefined()
  expect(reactionCue(base, row('pro'))).toBe('reaction-pro')
})

it('only sounds new reactions and prefers a local change in a batch', () => {
  const rows = (...reactions: AnswerReaction[]) => [{
    player_id: 'a', answer: 'x', points: 1, point_pick: 1, value: null, distance: null, reactions,
  }]
  const pro = rows({ kind: 'pro', total: 1, mine: false })
  const more = rows({ kind: 'pro', total: 2, mine: false })
  const tea = rows({ kind: 'laugh', total: 1, mine: true })
  expect(reactionCue([], pro)).toBeUndefined()
  expect(reactionCue(rows(), tea)).toBe('reaction-laugh')
  expect(reactionCue(pro, more)).toBe('reaction-pro')
  expect(reactionCue(more, pro)).toBeUndefined()
  expect(reactionCue(tea, rows())).toBeUndefined()
  expect(reactionCue(tea, structuredClone(tea))).toBeUndefined()
  expect(reactionCue(tea, rows(
    { kind: 'pro', total: 1, mine: false },
    { kind: 'doubt', total: 1, mine: true },
  ))).toBe('reaction-doubt')
})
