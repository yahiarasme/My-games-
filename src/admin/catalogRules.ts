import type { CatalogRow } from './types'

export type Form = { sku: string; name: string; price: string; active: boolean; sort_order: string }
export const toForm = (r: CatalogRow): Form => ({
  sku: r.sku, name: r.name, price: String(r.price), active: r.active, sort_order: String(r.sort_order),
})

/** Mirrors the server rules in admin_update_catalog_item. The server is the authority. */
export function validate(f: Form): { name?: string; price?: string; sort_order?: string } {
  const e: { name?: string; price?: string; sort_order?: string } = {}
  const name = f.name.trim()
  if (name.length < 1 || name.length > 60) e.name = 'الاسم من ١ إلى ٦٠ حرفًا.'
  if (!/^\d+$/.test(f.price.trim()) || Number(f.price) < 1 || Number(f.price) > 100000) e.price = 'السعر رقم صحيح من ١ إلى ١٠٠٠٠٠.'
  if (!/^\d+$/.test(f.sort_order.trim()) || Number(f.sort_order) > 1000) e.sort_order = 'الترتيب رقم من ٠ إلى ١٠٠٠.'
  return e
}
