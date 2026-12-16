export const AVATARS = ['🦊', '🐼', '🐯', '🐨', '🐸', '🐵', '🦁', '🐰', '🐧', '🦉', '🐙', '🐳'] as const

export interface LocalIdentity {
  name: string
  avatar: string
}

const KEY = 'lamma-identity'

/** Remembers the last name/avatar to prefill forms. Not used for authorisation. */
export function loadIdentity(): LocalIdentity {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LocalIdentity
      if (typeof parsed.name === 'string' && typeof parsed.avatar === 'string') return parsed
    }
  } catch {
    /* ignore */
  }
  return { name: '', avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] }
}

export function saveIdentity(identity: LocalIdentity) {
  try {
    localStorage.setItem(KEY, JSON.stringify(identity))
  } catch {
    /* ignore */
  }
}
