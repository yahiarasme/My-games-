import { afterEach, describe, expect, it, vi } from 'vitest'
import { clips, ReactionListener, RoomAudio, reactionBoard, reactionCue, screenCue, soundPreference } from './sounds'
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

type Told = [target: string, kind: AnswerReaction['kind'], total: number, mine?: boolean]
const kinds = ['pro', 'laugh', 'doubt', 'chicken', 'donkey', 'croc', 'cat', 'frog', 'rooster'] as const

/** A snapshot of a round where a, b and c answered. Each call is a new object, like every fetch. */
function snapOf(phase: 'ANSWERING' | 'REVEAL', told: Told[] = [], o: { submitted?: boolean; scores?: boolean; round?: string; rows?: string[]; game?: string } = {}) {
  const rows = (o.rows ?? ['a', 'b', 'c']).map(player_id => ({
    player_id, answer: 'x', reactions: told.filter(t => t[0] === player_id).map(([, kind, total, mine = false]) => ({ kind, total, mine })),
  }))
  const submitted = o.submitted ?? true
  return {
    room: { id: 'room', phase, session_number: 1 },
    round: {
      id: o.round ?? 'r1', game_type: o.game ?? 'closest', showing_scores: o.scores ?? false, my_submission: submitted ? { answer: 'x' } : null,
      ...(phase === 'ANSWERING' ? { live_answers: rows } : { reveal: { results: rows } }),
    },
  } as unknown as RoomSnapshot
}
const on = { audible: true, visible: true }
const muted = { audible: false, visible: true }
const hidden = { audible: true, visible: false }
/** Feeds snapshots to one listener and returns what it played. */
const heard = (...steps: [RoomSnapshot, typeof on][]) => {
  const listener = new ReactionListener()
  return steps.map(([snap, state]) => listener.next(snap, state))
}

describe('reaction sounds from the live answers to the reveal', () => {
  it.each(kinds)('plays %s once while waiting for the others', kind => {
    const told: Told[] = [['b', kind, 1]]
    expect(heard([snapOf('ANSWERING'), on], [snapOf('ANSWERING', told), on], [snapOf('ANSWERING', told), on]))
      .toEqual([undefined, `reaction-${kind}`, undefined])
  })

  it.each(['closest', 'unique_answer', 'common', 'who_am_i', 'majority'])('does not depend on the game (%s)', game => {
    expect(heard([snapOf('ANSWERING', [], { game }), on], [snapOf('ANSWERING', [['a', 'cat', 1]], { game }), on])[1]).toBe('reaction-cat')
  })

  it('is silent on the first snapshot, after a refresh and right after submitting', () => {
    const old: Told[] = [['b', 'cat', 2], ['c', 'pro', 1, true]]
    expect(heard([snapOf('ANSWERING', old), on])).toEqual([undefined])
    expect(heard([snapOf('REVEAL', old), on])).toEqual([undefined])
    expect(heard([snapOf('ANSWERING', old, { submitted: false }), on], [snapOf('ANSWERING', old), on])).toEqual([undefined, undefined])
  })

  it('never reads live answers for a player who has not submitted, even if a snapshot carried them', () => {
    expect(reactionBoard(snapOf('ANSWERING', [['b', 'cat', 1]], { submitted: false }))).toBeUndefined()
    expect(heard([snapOf('ANSWERING', [], { submitted: false }), on], [snapOf('ANSWERING', [['b', 'cat', 1]], { submitted: false }), on])[1]).toBeUndefined()
  })

  it('carries the baseline into the reveal: old reactions stay silent, one that arrives with it plays', () => {
    const live: Told[] = [['b', 'cat', 1]]
    const step: [RoomSnapshot, typeof on][] = [[snapOf('ANSWERING'), on], [snapOf('ANSWERING', live), on]]
    expect(heard(...step, [snapOf('REVEAL', live), on], [snapOf('REVEAL', live), on])).toEqual([undefined, 'reaction-cat', undefined, undefined])
    expect(heard(...step, [snapOf('REVEAL', [...live, ['c', 'frog', 1]]), on])[2]).toBe('reaction-frog')
  })

  it('stops at the scores, stays silent coming back and starts over with the next round', () => {
    const live: Told[] = [['b', 'cat', 1]]
    expect(heard(
      [snapOf('REVEAL'), on], [snapOf('REVEAL', live, { scores: true }), on], [snapOf('REVEAL', live), on],
      [snapOf('ANSWERING', [['b', 'pro', 1]], { round: 'r2' }), on],
    )).toEqual([undefined, undefined, undefined, undefined])
  })

  it('hears a reaction on an answer that arrived in the same snapshot', () => {
    expect(heard([snapOf('ANSWERING', [], { rows: ['a'] }), on], [snapOf('ANSWERING', [['b', 'croc', 1]], { rows: ['a', 'b'] }), on])[1]).toBe('reaction-croc')
  })

  it('plays only the new sticker on a change and nothing on a removal', () => {
    expect(heard(
      [snapOf('ANSWERING'), on], [snapOf('ANSWERING', [['b', 'cat', 1]]), on],
      [snapOf('ANSWERING', [['b', 'frog', 1]]), on], [snapOf('ANSWERING'), on],
    )).toEqual([undefined, 'reaction-cat', 'reaction-frog', undefined])
  })

  it('makes one sound of a busy snapshot, the local player\'s if there is one', () => {
    const crowd: Told[] = [['a', 'cat', 2], ['b', 'frog', 1], ['c', 'rooster', 1]]
    expect(heard([snapOf('ANSWERING'), on], [snapOf('ANSWERING', crowd), on])[1]).toBe('reaction-cat')
    expect(heard([snapOf('ANSWERING'), on], [snapOf('ANSWERING', [...crowd, ['c', 'doubt', 1, true]]), on])[1]).toBe('reaction-doubt')
  })

  it('does not catch up after unmuting or reconnecting', () => {
    const missed: Told[] = [['b', 'cat', 1]]
    const more: Told[] = [...missed, ['c', 'pro', 1]]
    const same = snapOf('ANSWERING', missed)
    // Unmuting re-reads the snapshot on screen; reconnecting brings a new one with it.
    expect(heard([snapOf('ANSWERING'), on], [same, muted], [same, on], [snapOf('ANSWERING', more), on])).toEqual([undefined, undefined, undefined, 'reaction-pro'])
    expect(heard([snapOf('ANSWERING'), on], [snapOf('ANSWERING'), muted], [snapOf('ANSWERING', missed), on], [snapOf('ANSWERING', more), on]))
      .toEqual([undefined, undefined, undefined, 'reaction-pro'])
  })

  it('does not replay or catch up after the tab was hidden', () => {
    const before = snapOf('ANSWERING')
    const missed: Told[] = [['b', 'cat', 1]]
    // Back on the old snapshot first, then the refetch with what was missed, then something new.
    expect(heard([before, on], [before, hidden], [before, on], [snapOf('ANSWERING', missed), on], [snapOf('REVEAL', [...missed, ['c', 'pro', 1]]), on]))
      .toEqual([undefined, undefined, undefined, undefined, 'reaction-pro'])
  })
})

it('keeps one channel: a reaction replaces a reaction, waits for nothing and never cuts the last seconds', async () => {
  const played: number[] = []
  const stopped = vi.fn()
  let id = 0
  class Audio {
    state = 'running'
    decodeAudioData = async () => ({ duration: 5 })
    createBufferSource = () => {
      const n = id++
      return { connect: vi.fn(), start: () => played.push(n), stop: () => stopped(n) }
    }
    close = vi.fn(async () => {})
  }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) })))
  vi.stubGlobal('window', { AudioContext: Audio })
  vi.stubGlobal('AudioContext', Audio)
  vi.stubGlobal('document', { hidden: false })
  const audio = new RoomAudio()
  audio.unlock()
  await new Promise(resolve => setTimeout(resolve, 0))
  audio.react('reaction-cat')
  audio.react('reaction-frog')
  expect(played).toEqual([0, 1])
  expect(stopped.mock.calls).toEqual([[0]])
  audio.stop(true) // The reveal lets a reaction finish.
  expect(stopped).toHaveBeenCalledTimes(1)
  for (const critical of ['countdown', 'heartbeat', 'time-up'] as const) {
    audio.play(critical)
    const before = played.length
    audio.react('reaction-cat')
    expect(played).toHaveLength(before)
  }
  audio.stop()
  audio.react('reaction-cat')
  expect(played).toHaveLength(6)
})

it('fades the fanfare out for a victory celebration instead of cutting it', async () => {
  const stop = vi.fn()
  const ramp = vi.fn()
  const node = { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: ramp }, connect: vi.fn() }
  class Audio {
    state = 'running'
    currentTime = 10
    decodeAudioData = async () => ({ duration: 5 })
    createGain = () => node
    createBufferSource = () => ({ connect: () => node, disconnect: vi.fn(), start: vi.fn(), stop })
    close = vi.fn(async () => {})
  }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) })))
  vi.stubGlobal('window', { AudioContext: Audio })
  vi.stubGlobal('AudioContext', Audio)
  vi.stubGlobal('document', { hidden: false })
  const audio = new RoomAudio()
  audio.fade() // Nothing is playing: nothing happens.
  audio.unlock()
  await new Promise(resolve => setTimeout(resolve, 0))
  audio.play('winner')
  audio.fade()
  expect(ramp).toHaveBeenCalledWith(0, 10.25)
  expect(stop.mock.calls).toEqual([[10.25]])
  audio.stop()
  expect(stop).toHaveBeenCalledTimes(1)
})
