import { expect, it } from 'vitest'
import { AVATARS } from '@/lib/identity'
import { faceOf } from './anchors'
import silentBeats from './silent/beats.json'
import { silent } from './silent'
import tuktukBeats from './tuktuk/beats.json'
import { tuktuk } from './tuktuk'
import zaffaBeats from './zaffa/beats.json'
import { zaffa } from './zaffa'

it('keeps every beat inside its entrance, in order', () => {
  const hits = zaffaBeats.hits.map(([at]) => at as number)
  expect(hits).toEqual([...hits].sort((a, b) => a - b))
  expect(Math.max(...hits) * 1000).toBeLessThan(zaffa.duration)
  for (const [at, length] of zaffaBeats.mizmar) expect((at! + length!) * 1000).toBeLessThan(zaffa.duration)
  const { steps, light, tap, seat, adjust, home } = silentBeats
  const cues = [...steps, light, tap, seat, adjust, home]
  expect(cues).toEqual([...cues].sort((a, b) => a - b))
  expect(home * 1000).toBeLessThan(silent.duration)
  const { burst, bread, crates, brake, stop, pop, cap, words, plate, charge } = tuktukBeats
  const drive = [burst, bread, crates, brake, stop, pop, cap, ...words, plate, charge, tuktukBeats.home]
  expect(drive).toEqual([...drive].sort((a, b) => a - b))
  expect(tuktukBeats.home * 1000).toBeLessThan(tuktuk.duration)
  for (const [at, length] of tuktukBeats.horn) expect((at! + length!) * 1000).toBeLessThan(tuktuk.duration)
})

it('knows where to put the sunglasses and the tarboosh on every character', () => {
  for (const avatar of [...AVATARS, '🦊']) {
    const { x, y, gap, hat } = faceOf(avatar)
    for (const at of [x, y, hat[0], hat[1]]) {
      expect(at).toBeGreaterThan(5)
      expect(at).toBeLessThan(95)
    }
    expect(gap).toBeGreaterThan(5)
    expect(hat[1]).toBeLessThan(y)
  }
})
