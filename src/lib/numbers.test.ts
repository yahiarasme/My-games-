import { describe, expect, it } from 'vitest'
import { formatNumber, normalizeDigits, parseAnswerNumber } from './numbers'

describe('normalizeDigits', () => {
  it('converts Arabic-Indic and Persian digits', () => {
    expect(normalizeDigits('١٢٣٤')).toBe('1234')
    expect(normalizeDigits('۱۲۳۴')).toBe('1234')
    expect(normalizeDigits('٣٫٥')).toBe('3.5')
  })
})

describe('parseAnswerNumber (mirrors the server parser)', () => {
  it.each([
    ['1869', 1869],
    ['١٨٦٩', 1869],
    ['١٬٤٤٠', 1440],
    ['299,792', 299792],
    [' 8 849 ', 8849],
    ['-12', -12],
    ['−12', -12],
    ['3.25', 3.25],
    ['٣٫٢٥', 3.25],
  ])('accepts %s', (input, expected) => {
    expect(parseAnswerNumber(input)).toBe(expected)
  })

  it.each(['', 'abc', '12a', '1.2.3', '--1', '1e5', '1234567890123456', '1.1234567'])('rejects %s', (input) => {
    expect(parseAnswerNumber(input)).toBeNull()
  })
})

describe('formatNumber', () => {
  it('uses Latin digits with grouping', () => {
    expect(formatNumber(299792)).toBe('299,792')
    expect(formatNumber('1869')).toBe('1,869')
    expect(formatNumber(null)).toBe('—')
  })
})
