import type { PlayerView } from './types'

export const RANK_SWAP_MS = 1300

/** Competition ranking: tied scores share a rank (1, 1, 3). */
export function rankPlayers(players: PlayerView[]) {
  const sorted = [...players].sort((a, b) => b.score - a.score)
  return sorted.map((p) => ({ ...p, rank: sorted.findIndex((x) => x.score === p.score) + 1 }))
}

/** The players who stand on the podium. */
export const podiumOf = (players: PlayerView[]) => rankPlayers(players).slice(0, 3)

/** Rebuild the order immediately before this round, including negative wagers. */
export function roundRanking(players: PlayerView[], gains: Record<string, number>) {
  const before = rankPlayers(players.map(p => ({ ...p, score: p.score - (gains[p.id] ?? 0) })))
  const after = rankPlayers(players)
  const previous = new Map(before.map(p => [p.id, p.rank]))
  const moves = new Map(after.map(p => [p.id, (previous.get(p.id) ?? p.rank) - p.rank]))
  return { before, after, moves }
}
