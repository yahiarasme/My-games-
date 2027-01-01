import { beforeEach, describe, expect, it, vi } from 'vitest'
import { carryOverStorageKey, mirroredAuthStorage } from './legacyStorage'

class MemoryStorage {
  private m = new Map<string, string>()
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
  clear() { this.m.clear() }
}
vi.stubGlobal('localStorage', new MemoryStorage())

describe('mirroredAuthStorage', () => {
  beforeEach(() => localStorage.clear())
  const s = mirroredAuthStorage('qeshta-', 'lamma-')

  it('reads an old-key session and adopts it under the new key', () => {
    localStorage.setItem('lamma-auth', 'S1')
    expect(s.getItem('qeshta-auth')).toBe('S1')
    expect(localStorage.getItem('qeshta-auth')).toBe('S1')
  })
  it('writes both keys so a token refresh never leaves the old copy stale', () => {
    s.setItem('qeshta-auth', 'S2')
    expect(localStorage.getItem('lamma-auth')).toBe('S2')
  })
  it('prefers the new key when both exist', () => {
    localStorage.setItem('lamma-auth', 'old'); localStorage.setItem('qeshta-auth', 'new')
    expect(s.getItem('qeshta-auth')).toBe('new')
  })
  it('takes the old copy when it has the later expiry (after rollback and roll-forward)', () => {
    localStorage.setItem('qeshta-auth', JSON.stringify({ expires_at: 100, t: 'a' }))
    localStorage.setItem('lamma-auth', JSON.stringify({ expires_at: 200, t: 'b' }))
    expect(JSON.parse(s.getItem('qeshta-auth')!).t).toBe('b')
    expect(JSON.parse(localStorage.getItem('qeshta-auth')!).t).toBe('b')
  })
  it('sign-out clears both, so nothing is brought back', () => {
    localStorage.setItem('lamma-auth', 'S1'); s.getItem('qeshta-auth')
    s.removeItem('qeshta-auth')
    expect(s.getItem('qeshta-auth')).toBeNull()
    expect(localStorage.getItem('lamma-auth')).toBeNull()
  })
  it('also mirrors the PKCE code verifier key', () => {
    s.setItem('qeshta-auth-code-verifier', 'v')
    expect(localStorage.getItem('lamma-auth-code-verifier')).toBe('v')
  })
})

describe('carryOverStorageKey', () => {
  it('moves a value once and keeps an existing new value', () => {
    localStorage.clear(); localStorage.setItem('a', '1')
    carryOverStorageKey('a', 'b'); expect(localStorage.getItem('b')).toBe('1'); expect(localStorage.getItem('a')).toBeNull()
    localStorage.setItem('c', 'x'); carryOverStorageKey('a', 'c'); expect(localStorage.getItem('c')).toBe('x')
  })
})
