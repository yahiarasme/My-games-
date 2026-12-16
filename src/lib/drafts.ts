import { createStore, del, get, set } from 'idb-keyval'

/**
 * Local answer drafts per round (plan.md §6). A draft is never treated as
 * submitted: `pending` means the player pressed submit but the server has not
 * confirmed yet, and the same idempotency key is reused on every retry.
 */
export interface AnswerDraft {
  answer: string
  pick: number | null
  status: 'draft' | 'pending'
  idempotencyKey?: string
  updatedAt: number
}

const memory = new Map<string, AnswerDraft>()
let store: ReturnType<typeof createStore> | null = null
try {
  if (typeof indexedDB !== 'undefined') store = createStore('lamma', 'drafts')
} catch {
  store = null
}

const key = (roundId: string, playerId: string) => `${playerId}:${roundId}`

export async function loadDraft(roundId: string, playerId: string): Promise<AnswerDraft | undefined> {
  const k = key(roundId, playerId)
  if (!store) return memory.get(k)
  try {
    return (await get<AnswerDraft>(k, store)) ?? memory.get(k)
  } catch {
    return memory.get(k)
  }
}

export async function saveDraft(roundId: string, playerId: string, draft: AnswerDraft): Promise<void> {
  const k = key(roundId, playerId)
  memory.set(k, draft)
  if (!store) return
  try {
    await set(k, draft, store)
  } catch {
    /* private mode / quota: memory copy still works for this tab */
  }
}

export async function clearDraft(roundId: string, playerId: string): Promise<void> {
  const k = key(roundId, playerId)
  memory.delete(k)
  if (!store) return
  try {
    await del(k, store)
  } catch {
    /* ignore */
  }
}
