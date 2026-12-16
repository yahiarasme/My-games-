import { describe, expect, it } from 'vitest'
import type { RevealResult } from '@/lib/types'
import { groupAnswers, unclaimedAnswers } from './groups'

const base = { point_pick: null, value: null, distance: null, source: 'system' as const }
const results: RevealResult[] = [
  { ...base, player_id: 'a', answer: 'مِصر', normalized: 'مصر', status: 'accepted', canonical: 'مصر', same_count: 2, points: 0 },
  { ...base, player_id: 'b', answer: 'جمهورية مصر العربية', normalized: 'جمهوريهمصرعربيه', status: 'accepted', canonical: 'مصر', same_count: 2, points: 0 },
  { ...base, player_id: 'c', answer: 'المغرب', normalized: 'مغرب', status: 'accepted', canonical: 'المغرب', same_count: 1, points: 1 },
  { ...base, player_id: 'd', answer: 'الجزائر', normalized: 'جزاير', status: 'unknown', canonical: null, same_count: 0, points: 0 },
  { ...base, player_id: 'e', answer: null, normalized: null, status: 'none', canonical: null, same_count: null, points: 0 },
]

describe('groupAnswers', () => {
  it('groups by the answer it counts as, keeps raw spellings, and lists answers waiting for review first', () => {
    const groups = groupAnswers(results)
    expect(groups.map((g) => g.key)).toEqual(['n:جزاير', 'k:المغرب', 'k:مصر'])
    expect(groups[2].answers).toEqual(['مِصر', 'جمهورية مصر العربية'])
    expect(groups[2].normalized).toEqual(['مصر', 'جمهوريهمصرعربيه'])
    expect(groups[2].playerIds).toEqual(['a', 'b'])
  })

  it('skips players without an answer', () => {
    expect(groupAnswers(results).flatMap((g) => g.playerIds)).not.toContain('e')
  })
})

describe('unclaimedAnswers', () => {
  it('lists accepted answers nobody gave', () => {
    expect(unclaimedAnswers(['مصر', 'المغرب', 'تونس'], groupAnswers(results))).toEqual(['تونس'])
  })
})
