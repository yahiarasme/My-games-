import type { AnswerStatus, RevealResult } from '@/lib/types'

/**
 * One row on the reveal screen. Answers are grouped by the accepted answer they
 * count as, or that the system matched (so "مصر" and an alias of it stay together
 * even after the host rejects them); anything else by its normalized text.
 * A host verdict applies to every normalized spelling in the row.
 */
export interface AnswerGroup {
  key: string
  normalized: string[]
  answers: string[]
  playerIds: string[]
  status: AnswerStatus
  source: 'system' | 'host'
  canonical: string | null
  sameCount: number
  points: number
}

const ORDER: Record<AnswerStatus, number> = { unknown: 0, accepted: 1, rejected: 2, none: 3 }

export function groupAnswers(results: RevealResult[]): AnswerGroup[] {
  const groups = new Map<string, AnswerGroup>()
  for (const r of results) {
    if (r.answer === null || !r.normalized) continue
    const anchor = r.status === 'accepted' ? r.canonical : r.matched
    const key = anchor ? `k:${anchor}` : `n:${r.normalized}`
    let g = groups.get(key)
    if (!g) {
      g = {
        key,
        normalized: [],
        answers: [],
        playerIds: [],
        status: r.status ?? 'unknown',
        source: r.source ?? 'system',
        canonical: r.canonical ?? null,
        sameCount: r.same_count ?? 0,
        points: r.points,
      }
      groups.set(key, g)
    }
    g.playerIds.push(r.player_id)
    if (!g.normalized.includes(r.normalized)) g.normalized.push(r.normalized)
    if (!g.answers.includes(r.answer)) g.answers.push(r.answer)
  }
  return [...groups.values()].sort(
    (a, b) =>
      ORDER[a.status] - ORDER[b.status] ||
      b.points - a.points ||
      (a.canonical ?? a.answers[0]).localeCompare(b.canonical ?? b.answers[0], 'ar'),
  )
}

/** Accepted answers that nobody gave this round. */
export function unclaimedAnswers(accepted: string[], groups: AnswerGroup[]): string[] {
  const claimed = new Set(groups.filter((g) => g.status === 'accepted' && g.canonical).map((g) => g.canonical))
  return accepted.filter((a) => !claimed.has(a))
}
