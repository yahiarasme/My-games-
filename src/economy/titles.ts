/**
 * Titles: a short line of text under the player's name, bought once in الكشك for 50 فكّة.
 * The server owns names and prices (catalog_items, migration 053); this list feeds the local
 * preview and tells a title SKU from a frame SKU.
 */
export interface TitleItem { id: string; name: string; price: number }

export const TITLES: readonly TitleItem[] = [
  { id: 'title-ibn-balad', name: 'ابن البلد', price: 50 },
  { id: 'title-gaw', name: 'صاحب الجو', price: 50 },
  { id: 'title-osta', name: 'الأسطى', price: 50 },
  { id: 'title-omda', name: 'عمدة الحتة', price: 50 },
  { id: 'title-demagh', name: 'دماغ تقيلة', price: 50 },
  { id: 'title-harif', name: 'حريف', price: 50 },
]

const BY_ID = new Map(TITLES.map(t => [t.id, t]))
export const getTitle = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined)
/** SKUs are final: every title starts with `title-`, every frame with `frame-`. */
export const isTitleId = (id: string | null | undefined) => !!id && id.startsWith('title-')
