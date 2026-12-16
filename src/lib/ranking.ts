import type { PlayerView } from './types'

/** Competition ranking: tied scores share a rank (1, 1, 3). */
export function rankPlayers(players: PlayerView[]) {
  const sorted = [...players].sort((a, b) => b.score - a.score)
  return sorted.map((p) => ({ ...p, rank: sorted.findIndex((x) => x.score === p.score) + 1 }))
}
