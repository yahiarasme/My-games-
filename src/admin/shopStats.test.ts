import { describe, expect, it } from 'vitest'
import { rank, wornShare } from './shopStatsRank'
import type { ShopStatsItem } from './types'

const item = (o: Partial<ShopStatsItem>): ShopStatsItem => ({
  sku: 'x', slot: 'frame', name: 'س', price: 75, active: true, owners: 0, paid_sales: 0, revenue: 0,
  sales_period: 0, revenue_period: 0, last_sale_at: null, equipped: 0, times_shown: null, ...o,
})

describe('shop stats ranking', () => {
  it('ranks by sales in the period, then all time', () => {
    const a = item({ sku: 'a', name: 'أ', sales_period: 1, paid_sales: 9 })
    const b = item({ sku: 'b', name: 'ب', sales_period: 3, paid_sales: 3 })
    const c = item({ sku: 'c', name: 'ج', sales_period: 1, paid_sales: 2 })
    expect(rank([a, b, c], 'sales').map((i) => i.sku)).toEqual(['b', 'a', 'c'])
  })
  it('ranks by items worn now, then share, and does not mutate the input', () => {
    const a = item({ sku: 'a', name: 'أ', equipped: 2, owners: 10 })
    const b = item({ sku: 'b', name: 'ب', equipped: 2, owners: 4 })
    const c = item({ sku: 'c', name: 'ج', equipped: 5, owners: 5 })
    const input = [a, b, c]
    expect(rank(input, 'usage').map((i) => i.sku)).toEqual(['c', 'b', 'a'])
    expect(input.map((i) => i.sku)).toEqual(['a', 'b', 'c'])
  })
  it('share is null with no owners', () => {
    expect(wornShare({ owners: 0, equipped: 0 })).toBeNull()
    expect(wornShare({ owners: 4, equipped: 1 })).toBe(25)
  })
})
