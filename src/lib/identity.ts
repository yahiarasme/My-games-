import { carryOverStorageKey } from './legacyStorage'

export const AVATAR_LABELS = {
  cream: 'قشطة', falafel: 'طعمية', tea: 'شاي صعيدي', eggplant: 'عريس الجنة', bean: 'فولة',
  jug: 'قلة', tuktuk: 'توكتوك', koshari: 'كشري', bread: 'عيش بلدي', fish: 'سمكة',
  mango: 'مانجا', microbus: 'ميكروباص', donkey: 'حمار', camel: 'جمل', cat: 'قطة',
  bird: 'طائر', slipper: 'شبشب', gas: 'أنبوبة', fan: 'مروحة', pyramid: 'هرم',
} as const

export type AvatarId = keyof typeof AVATAR_LABELS
export const AVATARS = Object.keys(AVATAR_LABELS) as AvatarId[]
export const isEgyptianAvatar = (value: string): value is AvatarId =>
  Object.prototype.hasOwnProperty.call(AVATAR_LABELS, value)

export function avatarUrl(avatar: string): string | null {
  // Keep the persisted eggplant ID for existing players, but avoid stale cached art.
  if (!isEgyptianAvatar(avatar)) return null
  const asset = avatar === 'eggplant' ? 'groom' : avatar
  return `${import.meta.env.BASE_URL}avatars/${asset}.webp`
}

export interface PlayerProfile {
  id: string
  display_name: string
  avatar: string
}

export interface LocalIdentity { name: string; avatar: string }
const KEY = 'qeshta-identity'
carryOverStorageKey('lamma-identity', KEY)

/** Legacy local identity is only a form prefill, never authorization. */
export function loadIdentity(): LocalIdentity {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LocalIdentity
      if (typeof parsed.name === 'string') return { name: parsed.name, avatar: isEgyptianAvatar(parsed.avatar) ? parsed.avatar : 'cream' }
    }
  } catch { /* ignore unavailable storage */ }
  return { name: '', avatar: 'cream' }
}

const OAUTH_DRAFT = 'qeshta-oauth-profile-draft'

/** A one-tab form draft survives the Google redirect without replacing server identity. */
export function rememberOAuthDraft(draft: LocalIdentity) {
  try { sessionStorage.setItem(OAUTH_DRAFT, JSON.stringify(draft)) } catch { /* optional */ }
}

export function readOAuthDraft(): LocalIdentity | null {
  try {
    const raw = sessionStorage.getItem(OAUTH_DRAFT)
    if (!raw) return null
    const draft = JSON.parse(raw) as LocalIdentity
    return typeof draft.name === 'string' && isEgyptianAvatar(draft.avatar) ? draft : null
  } catch { return null }
}

export function clearOAuthDraft() {
  try { sessionStorage.removeItem(OAUTH_DRAFT) } catch { /* optional */ }
}
