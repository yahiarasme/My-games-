import { describe, expect, it } from 'vitest'
import { validate } from './catalogRules'

const ok = { sku: 'frame-tea', name: 'إطار الشاي', price: '75', active: true, sort_order: '1' }

describe('catalog editor validation', () => {
  it('accepts the shipped values', () => expect(validate(ok)).toEqual({}))
  it('rejects empty and over-long names', () => {
    expect(validate({ ...ok, name: '   ' }).name).toBeTruthy()
    expect(validate({ ...ok, name: 'x'.repeat(61) }).name).toBeTruthy()
  })
  it('rejects zero, negative, fractional, blank and huge prices', () => {
    for (const price of ['0', '-5', '7.5', '', 'abc', '100001']) expect(validate({ ...ok, price }).price).toBeTruthy()
    expect(validate({ ...ok, price: '100000' }).price).toBeUndefined()
  })
  it('bounds the sort order', () => {
    expect(validate({ ...ok, sort_order: '-1' }).sort_order).toBeTruthy()
    expect(validate({ ...ok, sort_order: '1001' }).sort_order).toBeTruthy()
    expect(validate({ ...ok, sort_order: '0' }).sort_order).toBeUndefined()
  })
})
