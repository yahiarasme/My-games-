/**
 * Titles: a short animated badge under the player's name, bought once in الكشك.
 * The server owns names and prices (catalog_items, migration 053). The badge look ships here, by SKU,
 * the same way frame artwork does. Names and prices below only feed the local preview.
 */
export type TitleStyle = 'fire' | 'gold' | 'volt'
export interface TitleItem { id: string; name: string; price: number; style: TitleStyle }
/** What a room shares about a worn title. */
export interface WornTitle { sku: string; name: string }

export const TITLES: readonly TitleItem[] = [
  { id: 'title-mewalaaha', name: 'مولّعها', price: 50, style: 'fire' },
  { id: 'title-mahadesh', name: 'محدش قدّي', price: 50, style: 'fire' },
  { id: 'title-aksab', name: 'جاي أكسب', price: 50, style: 'fire' },
  { id: 'title-basha', name: 'الباشا', price: 50, style: 'gold' },
  { id: 'title-rayes', name: 'الريّس', price: 50, style: 'gold' },
  { id: 'title-prince', name: 'برنس الليلة', price: 50, style: 'gold' },
  { id: 'title-lasaa', name: 'دماغه لاسعة', price: 50, style: 'volt' },
  { id: 'title-ghaltan', name: 'غلطان بثقة', price: 50, style: 'volt' },
  { id: 'title-hazz', name: 'بكسب بالحظ', price: 50, style: 'volt' },
]

const BY_ID = new Map(TITLES.map(t => [t.id, t]))
export const getTitle = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined)
/** A SKU newer than this build still gets a badge. */
export const titleStyle = (id: string): TitleStyle => getTitle(id)?.style ?? 'gold'
/** SKUs are final: every title starts with `title-`, every frame with `frame-`. */
export const isTitleId = (id: string | null | undefined) => !!id && id.startsWith('title-')
