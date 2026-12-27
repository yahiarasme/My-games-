import { expect, it } from 'vitest'
import { AVATARS } from '@/lib/identity'
import { faceOf } from './anchors'
import bikerBeats from './biker/beats.json'
import { biker } from './biker'
import silentBeats from './silent/beats.json'
import { silent } from './silent'
import superstarBeats from './superstar/beats.json'
import { superstar } from './superstar'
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
  const star = superstarBeats
  const premiere = [star.drop, star.bulbs, star.floor, star.open, star.carpet, ...star.posts, star.cross, star.press, ...star.steps, star.leap,
    star.star, star.bow, star.shades, star.sign, star.name, star.freeze, star.resume, star.capture, star.stamp, star.close, star.home]
  expect(premiere).toEqual([...premiere].sort((a, b) => a - b))
  expect(star.home * 1000).toBeLessThan(superstar.duration)
  // Nobody takes a picture while the picture is frozen.
  expect(star.flashes.filter((at) => at > star.freeze && at < star.resume)).toEqual([])
  const bike = bikerBeats
  const [hidden, one, two, last] = bike.revs
  const street = [bike.rumble, bike.alarm, bike.pass, bike.gone, hidden, bike.back, bike.slam, bike.skid, bike.reveal, one, two, ...bike.words,
    bike.name, bike.shades, last, bike.rear, bike.launch, bike.home]
  expect(street).toEqual([...street].sort((a, b) => a! - b!))
  for (const [at, length] of bike.horn) expect((at! + length!) * 1000).toBeLessThan(biker.duration)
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
