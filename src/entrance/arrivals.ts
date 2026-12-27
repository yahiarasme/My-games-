import type { JoinResult, RoomSnapshot } from '@/lib/types'
import { getEntrance } from './registry'

// Kept in memory only. Reloading an existing membership is not a join.
let joined: JoinResult | undefined
export function rememberJoin(result: JoinResult) {
  joined = result.rejoined ? undefined : result
  return result
}

export function arrivals(snap: RoomSnapshot, previous?: Set<string>, local = joined) {
  const ownJoin = local?.room_id === snap.room.id && local.player_id === snap.me.player_id
  return snap.players.filter(
    (p) =>
      p.id !== snap.room.host_player_id &&
      getEntrance(p.entrance) &&
      (previous ? !previous.has(p.id) : ownJoin && p.id === snap.me.player_id),
  )
}

// Never replay an already-running opening to a tab loading its initial snapshot.
export function opening(snap: RoomSnapshot, previous?: Set<string>) {
  const cue = snap.room.host_intro_at
  if (!cue || !previous || Date.parse(snap.server_now) - Date.parse(cue) > 4000) return
  return snap.players.find((p) => p.id === snap.room.host_player_id && getEntrance(p.lobby_entrance))
}
