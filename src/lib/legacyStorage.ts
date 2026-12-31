/**
 * The app used to be called Lamma. Browser storage written under the old
 * names must survive the rename, or guests would lose their anonymous
 * account (and its Fakka). Call this before anything reads the new key.
 */
export function carryOverStorageKey(oldKey: string, newKey: string, storage: Storage = localStorage) {
  try {
    if (storage.getItem(newKey) !== null) return
    const old = storage.getItem(oldKey)
    if (old === null) return
    storage.setItem(newKey, old)
    storage.removeItem(oldKey)
  } catch { /* storage unavailable: nothing to carry over */ }
}
