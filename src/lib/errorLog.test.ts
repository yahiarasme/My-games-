import { describe, expect, it } from 'vitest'
import { fingerprint, isNoise } from './errorFingerprint'

describe('error fingerprint', () => {
  it('is the same bug across builds and line numbers', () => {
    const a = 'TypeError: x is undefined\n    at f (https://a/assets/main-AbC123xy.js:10:20)\n    at g (https://a/assets/main-AbC123xy.js:30:5)'
    const b = 'TypeError: x is undefined\n    at f (https://a/assets/main-ZzZ999qq.js:77:2)\n    at g (https://a/assets/main-ZzZ999qq.js:90:1)'
    expect(fingerprint('window', 'x is undefined', a)).toBe(fingerprint('window', 'x is undefined', b))
  })
  it('keeps different bugs and sources apart', () => {
    expect(fingerprint('window', 'a')).not.toBe(fingerprint('window', 'b'))
    expect(fingerprint('window', 'a')).not.toBe(fingerprint('react', 'a'))
  })
  it('skips connection noise and browser extensions', () => {
    expect(isNoise('Failed to fetch')).toBe(true)
    expect(isNoise('ResizeObserver loop completed with undelivered notifications.')).toBe(true)
    expect(isNoise('boom', 'at x (chrome-extension://abc/inject.js:1:1)')).toBe(true)
    expect(isNoise('Cannot read properties of undefined')).toBe(false)
  })
})
