import { afterEach, expect, it, vi } from 'vitest'
import { clips, RoomAudio, screenCue, soundPreference } from './sounds'
import type { Phase, RoomSnapshot } from './types'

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
  expect(cue('REVEAL', '', true)).toBe('scores')
  expect(cue('WAGER', 'vote')).toBe('decider')
  expect(cue('WAGER')).toBeUndefined()
  expect(cue('FINISHED')).toBe('winner')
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
