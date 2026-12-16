import { ApiError, toApiError } from './errors'
import { ensureSession, isConfigured, supabase } from './supabase'
import type { GameTypeId, JoinResult, RoomSnapshot, SubmitReceipt } from './types'

const TIMEOUT_MS = 10_000

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  if (!isConfigured) throw new ApiError('not_configured')
  try {
    await ensureSession()
    const { data, error } = await supabase.rpc(fn, args).abortSignal(AbortSignal.timeout(TIMEOUT_MS))
    if (error) throw error
    return data as T
  } catch (err) {
    throw toApiError(err)
  }
}

export const api = {
  createRoom: (displayName: string, avatar: string) =>
    rpc<JoinResult>('create_room', { p_display_name: displayName, p_avatar: avatar }),

  joinRoom: (code: string, displayName: string, avatar: string) =>
    rpc<JoinResult>('join_room', { p_code: code, p_display_name: displayName, p_avatar: avatar }),

  snapshot: (code: string) => rpc<RoomSnapshot>('get_room_snapshot', { p_code: code }),

  updateSettings: (
    roomId: string,
    gameType: GameTypeId,
    rounds: number,
    answerSeconds: number,
    categories: string[],
    difficulties: string[],
  ) =>
    rpc<void>('update_room_settings', {
      p_room_id: roomId,
      p_game_type: gameType,
      p_rounds: rounds,
      p_answer_seconds: answerSeconds,
      p_categories: categories,
      p_difficulties: difficulties,
    }),

  /** Playable categories for a game, with published question counts. No answers. */
  listCategories: (gameType: GameTypeId) =>
    rpc<{ name: string; count: number }[]>('list_categories', { p_game_type: gameType }),

  startGame: (roomId: string) => rpc<void>('start_game', { p_room_id: roomId }),

  submitAnswer: (roundId: string, answer: string, idempotencyKey: string) =>
    rpc<SubmitReceipt>('submit_answer', {
      p_round_id: roundId,
      p_answer: answer,
      p_idempotency_key: idempotencyKey,
    }),

  nextRound: (roomId: string) => rpc<void>('next_round', { p_room_id: roomId }),

  playAgain: (roomId: string) => rpc<void>('play_again', { p_room_id: roomId }),
}
