/**
 * The app used to be called Lamma. Browser storage written under the old
 * names must survive the rename, or guests would lose their anonymous
 * account (and its Fakka).
 */

function local(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

/** One-time copy of a plain value from the old key to the new one (form prefills etc.). */
export function carryOverStorageKey(oldKey: string, newKey: string, storage: Storage | null = local()) {
  try {
    if (!storage || storage.getItem(newKey) !== null) return
    const old = storage.getItem(oldKey)
    if (old === null) return
    storage.setItem(newKey, old)
    storage.removeItem(oldKey)
  } catch { /* storage unavailable: nothing to carry over */ }
}

/**
 * Storage for the Supabase auth session. Reads fall back to the old key,
 * writes go to both keys and removals clear both. So the old copy never goes
 * stale (token refreshes) and never brings back a signed-out account, which
 * keeps a rollback to the previous build safe. Drop the old key in a later PR.
 */
function expiry(raw: string): number {
  try { return Number((JSON.parse(raw) as { expires_at?: number }).expires_at) || 0 } catch { return 0 }
}

export function mirroredAuthStorage(newPrefix: string, oldPrefix: string) {
  const old = (key: string) => oldPrefix + key.slice(newPrefix.length)
  return {
    getItem(key: string): string | null {
      const s = local()
      if (!s) return null
      try {
        const value = s.getItem(key)
        const legacy = s.getItem(old(key))
        if (legacy === null) return value
        // After a rollback and roll-forward the old copy can be the fresher
        // one (its refresh token is the one still valid), so take the later.
        if (value === null || expiry(legacy) > expiry(value)) { s.setItem(key, legacy); return legacy }
        return value
      } catch { return null }
    },
    setItem(key: string, value: string) {
      const s = local()
      if (!s) return
      try { s.setItem(key, value); s.setItem(old(key), value) } catch { /* full or blocked */ }
    },
    removeItem(key: string) {
      const s = local()
      if (!s) return
      try { s.removeItem(key); s.removeItem(old(key)) } catch { /* blocked */ }
    },
  }
}
