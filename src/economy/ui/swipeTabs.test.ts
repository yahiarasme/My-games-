import { describe, expect, it } from 'vitest'
import { landing, rubber } from './swipeTabs'

describe('swipe between tabs (right to left)', () => {
  it('pulling right turns to the next tab, pulling left goes back', () => {
    expect(landing(0, 2, 130, 0, 390)).toBe(1)
    expect(landing(1, 2, -130, 0, 390)).toBe(0)
  })
  it('a short slow pull goes back, a quick flick turns the page', () => {
    expect(landing(0, 2, 80, 0.1, 390)).toBe(0)
    expect(landing(0, 2, 60, 0.9, 390)).toBe(1)
  })
  it('flicking back before letting go does not turn the page', () => {
    expect(landing(0, 2, 80, -0.9, 390)).toBe(0)
  })
  it('stops at both ends and resists there', () => {
    expect(landing(2, 2, 300, 1, 390)).toBe(2)
    expect(landing(0, 2, -300, -1, 390)).toBe(0)
    expect(rubber(0, 2, -100)).toBe(-25)
    expect(rubber(2, 2, 100)).toBe(25)
    expect(rubber(1, 2, 100)).toBe(100)
  })
})
