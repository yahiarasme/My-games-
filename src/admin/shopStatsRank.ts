import type { ShopStatsItem } from './types'

export type Sort = 'sales' | 'usage'

/** Share of owners currently wearing the item, as a whole percent; null when nobody owns it. */
export const wornShare = (i: Pick<ShopStatsItem, 'owners' | 'equipped'>) => (i.owners > 0 ? Math.round((i.equipped / i.owners) * 100) : null)

/** Best sellers first (period sales, then all-time, then name), or most worn first (worn now, then share). Never mutates. */
export function rank(items: ShopStatsItem[], sort: Sort): ShopStatsItem[] {
  return [...items].sort((a, b) =>
    sort === 'sales'
      ? b.sales_period - a.sales_period || b.paid_sales - a.paid_sales || a.name.localeCompare(b.name, 'ar')
      : b.equipped - a.equipped || (wornShare(b) ?? -1) - (wornShare(a) ?? -1) || a.name.localeCompare(b.name, 'ar'),
  )
}
