export type Phase = 'LOBBY' | 'ANSWERING' | 'REVEAL' | 'FINISHED' | 'EXPIRED'
export type GameTypeId = 'closest' | 'unique_answer' | 'majority'

export interface RoomSettings {
  rounds: number
  answer_seconds: number
  early_lock: boolean
  submit_grace_ms: number
  difficulties?: ('easy' | 'medium' | 'hard')[]
}

export interface PlayerView {
  id: string
  display_name: string
  avatar: string
  role: 'host' | 'player'
  score: number
}

export interface RevealResult {
  player_id: string
  point_pick: number | null
  answer: string | null
  value: number | null
  distance: number | null
  points: number
}

export interface RoundView {
  id: string
  round_number: number
  total_rounds: number
  game_type: GameTypeId
  state: 'ANSWERING' | 'REVEAL' | 'SKIPPED'
  question: {
    prompt: string
    difficulty: 'easy' | 'medium' | 'hard'
    unit?: string
    options?: string[]
  }
  started_at: string
  deadline_at: string
  eligible_count: number
  submitted_count: number
  i_am_eligible: boolean
  my_used_picks: number[]
  my_submission: {
    receipt_id: string
    answer: string
    point_pick: number | null
    idempotency_key: string
    accepted_at: string
  } | null
  reveal?: {
    numeric_target: number | null
    results: RevealResult[]
  }
}

export interface RoomSnapshot {
  server_now: string
  room: {
    id: string
    code: string
    phase: Phase
    game_type: GameTypeId
    settings: RoomSettings
    host_player_id: string | null
    state_version: number
    session_number: number
  }
  me: { player_id: string; role: 'host' | 'player'; is_host: boolean }
  players: PlayerView[]
  round: RoundView | null
}

export interface JoinResult {
  room_id: string
  code: string
  player_id: string
  rejoined?: boolean
}

export interface SubmitReceipt {
  point_pick: number | null
  status: 'confirmed'
  receipt_id: string
  answer: string
  accepted_at: string
}
