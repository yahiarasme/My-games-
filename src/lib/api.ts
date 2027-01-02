import { rememberJoin } from '@/entrance/arrivals'
import { ApiError, toApiError } from './errors'
import { reportError } from './errorLog'
import { ensureSession, isConfigured, supabase } from './supabase'
import type { SupportState, TreatId } from '@/support/treats'
import type { PlayerProfile } from './identity'
import type { ProfileStats, RoomPlayerProfile } from './profileStats'
import type { ChatState, Difficulty, GameCard, GameOptions, GameTypeId, IncidentKind, LibraryPage, JoinResult, ReactionKind, RoomSnapshot, SubmitReceipt } from './types'

import type { ReplaceStickerRequest, ReplaceStickerResult, StickerSnapshot } from '@/economy/stickers'
import type { AdAttempt, AdPlacement, AdsState, CatalogSnapshot, DailyLimits, EquipResult, MatchReward, PurchaseResult, WalletSnapshot } from '@/economy/types'

const TIMEOUT_MS = 10_000

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  if (!isConfigured) throw new ApiError('not_configured')
  try {
    await ensureSession()
    const { data, error } = await supabase.rpc(fn, args).abortSignal(AbortSignal.timeout(TIMEOUT_MS))
    if (error) throw error
    return data as T
  } catch (err) {
    const api = toApiError(err)
    // A code we have no sentence for is a bug or a missing message: tell us, with the function that failed.
    if (api.code === 'unknown') reportError('api', err, fn)
    throw api
  }
}

export const api = {
  // Fakka economy. Every one is owner-only on the server.
  wallet: (cursor: number | null = null, limit = 20) => rpc<WalletSnapshot>('get_wallet', { p_cursor: cursor, p_limit: limit }),
  dailyLimits: () => rpc<DailyLimits>('get_daily_limits', {}),
  catalog: () => rpc<CatalogSnapshot>('list_catalog', {}),
  purchaseItem: (sku: string, version: number, requestId: string) =>
    rpc<PurchaseResult>('purchase_item', { p_sku: sku, p_version: version, p_request_id: requestId }),
  equipItem: (slot: 'frame' | 'title' | 'entrance' | 'celebration', sku: string | null) => rpc<EquipResult>('equip_item', { p_slot: slot, p_sku: sku }),
  stickers: () => rpc<StickerSnapshot>('get_stickers', {}),
  replaceSticker: (r: ReplaceStickerRequest) =>
    rpc<ReplaceStickerResult>('replace_sticker', { p_slot: r.slot, p_kind: r.kind, p_expected: r.expected }),
  matchReward: (roomId: string) => rpc<MatchReward>('get_match_reward', { p_room_id: roomId }),
  ads: () => rpc<AdsState>('get_ads', {}),
  beginAd: (placement: AdPlacement, receipt: string | null) => rpc<AdAttempt>('begin_ad', { p_placement: placement, p_receipt: receipt }),
  adAttempt: (id: string) => rpc<AdAttempt>('get_ad_attempt', { p_attempt: id }),
  confirmAd: (id: string) => rpc<AdAttempt>('confirm_ad', { p_attempt: id }),
  cancelAd: (id: string) => rpc<AdAttempt>('cancel_ad', { p_attempt: id }),
  support: () => rpc<SupportState>('get_support', {}),
  sendSupport: (id: string, treat: TreatId) => rpc<void>('send_support', { p_id: id, p_treat: treat }),
  ackSupportThanks: (id: string) => rpc<void>('ack_support_thanks', { p_id: id }),
  library: (search: string, offset: number) => rpc<LibraryPage>('list_library', { p_search: search, p_offset: offset }),
  gameCard: (gameId: string) => rpc<GameCard | { id?: undefined; cover: string | null }>('library_cover', { p_game_id: gameId }),
  profile: () => rpc<PlayerProfile | null>('get_player_profile', {}),
  profileStats: () => rpc<ProfileStats>('get_my_profile_stats', {}),
  /** Public profile of a player in the same room. Addressed by room membership id; never by auth id. */
  roomPlayerProfile: (roomId: string, playerId: string) =>
    rpc<RoomPlayerProfile>('get_room_player_profile', { p_room_id: roomId, p_player_id: playerId }),
  saveProfile: (name: string, avatar: string) => rpc<PlayerProfile>('save_player_profile', { p_display_name: name, p_avatar: avatar }),
  createRoom: (id: string, options: GameOptions) =>
    rpc<JoinResult>('host_profile_game', {
      p_game_id: id, p_rounds: options.rounds, p_answer_seconds: options.seconds, p_difficulties: [],
    }).then(rememberJoin),
  joinRoom: (code: string) => rpc<JoinResult>('join_profile_room', { p_code: code }).then(rememberJoin),

  snapshot: (code: string) => rpc<RoomSnapshot>('get_room_snapshot', { p_code: code }),

  updateSettings: (
    roomId: string,
    gameType: GameTypeId,
    rounds: number,
    answerSeconds: number,
  ) =>
    rpc<void>('update_room_settings', {
      p_room_id: roomId,
      p_game_type: gameType,
      p_rounds: rounds,
      p_answer_seconds: answerSeconds,
      p_difficulties: [],
    }),

  changeGame: (roomId: string, gameId: string, rounds: number, answerSeconds: number) =>
    rpc<void>('change_room_game', { p_room_id: roomId, p_game_id: gameId, p_rounds: rounds, p_answer_seconds: answerSeconds }),

  prepareHostEntrance: (roomId: string) => rpc<string | null>('prepare_host_entrance', { p_room_id: roomId }),
  startGame: (roomId: string) => rpc<void>('start_game', { p_room_id: roomId }),

  revealClue: (roundId: string, expected: number) =>
    rpc<void>('reveal_clue', { p_round_id: roundId, p_expected: expected }),

  submitAnswer: (roundId: string, answer: string, idempotencyKey: string, pick: number | null) =>
    rpc<SubmitReceipt>('submit_answer', {
      p_round_id: roundId,
      p_answer: answer,
      p_point_pick: pick,
      p_idempotency_key: idempotencyKey,
    }),

  /** Host only, on the reveal screen: null rejects only pending submissions. */
  reviewPlayer: (roundId: string, playerId: string | null, correct: boolean) =>
    rpc<void>('review_player_answer', { p_round_id: roundId, p_player_id: playerId, p_correct: correct }),

  voteFinalDifficulty: (roomId: string, difficulty: Difficulty) =>
    rpc<void>('vote_final_difficulty', { p_room_id: roomId, p_difficulty: difficulty }),

  setFinalStake: (roomId: string, stake: 0 | 5 | 20) => rpc<void>('set_final_stake', { p_room_id: roomId, p_stake: stake }),

  reactToAnswer: (roundId: string, target: string, kind: ReactionKind | null) =>
    rpc<void>('set_answer_reaction', { p_round_id: roundId, p_target_id: target, p_kind: kind }),
  setScoreboard: (roundId: string, visible: boolean) => rpc<void>('set_scoreboard', { p_round_id: roundId, p_visible: visible }),
  /** Testers only (admin or listed tester): fake players so one person can try a game. */
  canUseBots: () => rpc<boolean>('can_use_test_bots', {}),
  addBots: (roomId: string, count: number) => rpc<number>('add_test_bots', { p_room_id: roomId, p_count: count }),
  botsPlay: (roomId: string) => rpc<number>('bots_play', { p_room_id: roomId }),
  /** Host only. */
  removePlayer: (roomId: string, playerId: string) => rpc<void>('remove_player', { p_room_id: roomId, p_player_id: playerId }),
  /** Host only: hands the room to another player. */
  closeRoom: (roomId: string) => rpc<void>('close_room', { p_room_id: roomId }),
  transferHost: (roomId: string, playerId: string) => rpc<void>('transfer_host', { p_room_id: roomId, p_player_id: playerId }),
  /** Advisory only: tells the host a player left the screen or pasted while answering. */
  reportIncident: (roundId: string, kind: IncidentKind) => rpc<void>('report_incident', { p_round_id: roundId, p_kind: kind }),
  nextRound: (roomId: string) => rpc<void>('next_round', { p_room_id: roomId }),

  playAgain: (roomId: string) => rpc<void>('play_again', { p_room_id: roomId }),

  chat: (roomId: string) => rpc<ChatState>('get_room_chat', { p_room_id: roomId }),
  /** Retrying with the same clientId never creates a second message. */
  sendChat: (roomId: string, body: string, clientId: string) =>
    rpc<{ id: number; created_at: string }>('send_chat_message', { p_room_id: roomId, p_body: body, p_client_id: clientId }),
  /** Host only. */
  deleteChat: (roomId: string, messageId: number) =>
    rpc<void>('delete_chat_message', { p_room_id: roomId, p_message_id: messageId }),
  /** Host only. */
  muteChat: (roomId: string, playerId: string, muted: boolean) =>
    rpc<void>('set_chat_muted', { p_room_id: roomId, p_player_id: playerId, p_muted: muted }),
  /** Host only. */
  setChatEnabled: (roomId: string, enabled: boolean) =>
    rpc<void>('set_chat_enabled', { p_room_id: roomId, p_enabled: enabled }),
}
