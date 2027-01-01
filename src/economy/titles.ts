/**
 * Titles: a short animated badge under the player's name, bought once in الكشك.
 * The server owns names and prices (catalog_items, migration 053). The badge look ships here, by SKU,
 * the same way frame artwork does. Names and prices below only feed the local preview.
 */
export type TitleStyle = 'fire' | 'champ' | 'night' | 'volt' | 'luck' | 'queen' | 'girl' | 'gold'
export interface TitleItem { id: string; name: string; price: number; style: TitleStyle }
/** What a room shares about a worn title. */
export interface WornTitle { sku: string; name: string }

/** One look each: the art says what the words say. */
export const TITLES: readonly TitleItem[] = [
  { id: 'title-mewalaaha', name: 'مولّعها', price: 50, style: 'fire' },
  { id: 'title-mahadesh', name: 'محدش قدّي', price: 50, style: 'champ' },
  { id: 'title-prince', name: 'برنس الليلة', price: 50, style: 'night' },
  { id: 'title-lasaa', name: 'دماغي لاسعة', price: 50, style: 'volt' },
  { id: 'title-hazz', name: 'المحظوظ', price: 50, style: 'luck' },
  { id: 'title-queen', name: 'الملكة', price: 50, style: 'queen' },
  { id: 'title-girl', name: 'Just a girl', price: 50, style: 'girl' },
]

const BY_ID = new Map(TITLES.map(t => [t.id, t]))
export const getTitle = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined)
/** Retired titles (migration 067) and SKUs newer than this build still get a badge. */
export const titleStyle = (id: string): TitleStyle => getTitle(id)?.style ?? (id === 'title-aksab' ? 'fire' : 'gold')
/** SKUs are final: every title starts with `title-`, every frame with `frame-`. */
export const isTitleId = (id: string | null | undefined) => !!id && id.startsWith('title-')
