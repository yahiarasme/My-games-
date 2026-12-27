import type { JoinResult, RoomSnapshot } from '@/lib/types'

export const TUKTUK = 'entrance-tuktuk'

// Kept in memory only. Reloading an existing membership is not a join.
let joined: JoinResult | undefined
export function rememberJoin(result: JoinResult) {
  joined = result.rejoined ? undefined : result
  return result
}

export function arrivals(snap: RoomSnapshot, previous?: Set<string>, local = joined) {
  const ownJoin = local?.room_id === snap.room.id && local.player_id === snap.me.player_id
  return snap.players.filter(
    (p) => p.entrance === TUKTUK && (previous ? !previous.has(p.id) : ownJoin && p.id === snap.me.player_id),
  )
}
