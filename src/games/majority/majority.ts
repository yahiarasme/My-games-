import type { RevealResult } from '@/lib/types'

export type MajorityKind = 'normal' | 'unanimous' | 'all_alone'
export interface MajorityBar { text: string; votes: number; winner: boolean }

/**
 * Mirrors app_private.score_majority for display: an option wins when it has the most votes
 * and at least 2. Bars are sorted by votes, keeping the round's order between equals.
 */
export function majorityRound(options: { text: string; votes: number }[], results: RevealResult[] = []) {
  const total = options.reduce((sum, o) => sum + o.votes, 0)
  const top = Math.max(0, ...options.map(o => o.votes))
  const bars: MajorityBar[] = options
    .map((o, i) => ({ ...o, i, winner: top >= 2 && o.votes === top }))
    .sort((a, b) => b.votes - a.votes || a.i - b.i)
    .map(({ text, votes, winner }) => ({ text, votes, winner }))
  const used = options.filter(o => o.votes > 0).length
  const kind: MajorityKind = total === 0 ? 'normal'
    : top < 2 ? 'all_alone'
    : used === 1 && results.filter(r => r.answer !== null).length >= 2 ? 'unanimous'
    : 'normal'
  return { bars, kind, total }
}
