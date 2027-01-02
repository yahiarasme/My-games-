import tea from './art/tea.svg'
import koshary from './art/koshary.svg'
import kebab from './art/kebab.svg'
import calf from './art/calf.svg'

export type TreatId = 'tea' | 'koshary' | 'kebab' | 'calf'

export interface SupportState {
  enabled: boolean
  /** A confirmed treat this player has not been thanked for yet. */
  thanks: { id: string; treat: TreatId; amount: number } | null
  /** The rest is sent only while the feature is on. */
  pay_to?: string
  goal?: number | null
  raised?: number
  supporters?: number
  pending?: number
  treats?: { id: TreatId; amount: number }[]
}

/** Words and art only. Prices come from the server. */
export const TREATS: Record<TreatId, { name: string; note: string; thanks: string; art: string }> = {
  tea: { name: 'كوباية شاي', note: 'سكر زيادة', thanks: 'الشاي وصل، والسيرفر فاق!', art: tea },
  koshary: { name: 'طبق كشري', note: 'بالدقة والشطة', thanks: 'الكشري وصل، والسيرفر شبع!', art: koshary },
  kebab: { name: 'عزومة كباب', note: 'وكفتة كمان', thanks: 'الكباب وصل، وريحته جابت آخر الشارع!', art: kebab },
  calf: { name: 'ادبحله عجل', note: 'عزومة الكبار', thanks: 'العجل وصل، والمنطقة كلها بتدعيلك!', art: calf },
}

/**
 * The owner's own InstaPay payment link, found inside whatever the app's share button copied. Opening it on a phone opens
 * InstaPay with the receiver filled in; the amount is not part of the link. Nothing else is ever opened from here.
 */
export function instapayLink(text: string | undefined): string | null {
  return text?.match(/https:\/\/ipn\.eg\/S\/[A-Za-z0-9._-]+\/instapay\/[A-Za-z0-9]+/)?.[0] ?? null
}

export function peopleLabel(n: number): string {
  if (n === 1) return 'واحد عزم'
  if (n === 2) return 'اتنين عزموا'
  return `${n.toLocaleString('ar-EG')} ${n <= 10 ? 'عزموا' : 'واحد عزموا'}`
}

const DRAFT = 'qeshta-support-draft'
export interface Draft { id: string; treat: TreatId }

/** Paying means leaving for InstaPay; the phone may drop this tab meanwhile, so the treat sent is kept until the player answers. */
export function readDraft(): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as Draft | null
    return d && typeof d.id === 'string' && d.treat in TREATS ? d : null
  } catch { return null }
}
export function saveDraft(d: Draft | null) {
  try {
    if (d) localStorage.setItem(DRAFT, JSON.stringify(d))
    else localStorage.removeItem(DRAFT)
  } catch { /* Private mode: the flow still works, it just does not survive a reload. */ }
}
