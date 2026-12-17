import { describe, expect, it } from 'vitest'
import { AVATARS, AVATAR_LABELS, avatarUrl, isEgyptianAvatar } from './identity'

describe('Egyptian avatar catalog', () => {
  it('has exactly 20 distinct stable keys and accessible names', () => {
    expect(new Set(AVATARS).size).toBe(20)
    expect(AVATARS.every(id => !!AVATAR_LABELS[id] && !!avatarUrl(id))).toBe(true)
  })
  it('never turns arbitrary or legacy input into an asset path', () => {
    for (const value of ['🦊', '../admin', 'https://example.test', 'constructor', '__proto__', '']) {
      expect(isEgyptianAvatar(value)).toBe(false)
      expect(avatarUrl(value)).toBeNull()
    }
  })
})
