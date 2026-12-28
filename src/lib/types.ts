import type { WornTitle } from '@/economy/titles'
export type Phase = 'LOBBY' | 'ANSWERING' | 'REVEAL' | 'WAGER' | 'FINISHED' | 'EXPIRED'
export type Difficulty = 'easy' | 'medium' | 'hard'
export type GameTypeId = 'closest' | 'unique_answer' | 'majority' | 'common' | 'who_am_i'

export interface RoomSettings {
  library_id?: string
  library_name?: string
  library_count?: number
  rounds: number
  answer_seconds: number
  early_lock: boolean
  submit_grace_ms: number
  /** seconds for each wager stage (vote, then stake); the server default is 20 */
  wager_seconds?: number
  difficulties?: ('easy' | 'medium' | 'hard')[]
}

export interface GameOptions {
  rounds: number
  seconds: number
}

export interface PlayerView {
  id: string
  display_name: string
  avatar: string
  role: 'host' | 'player'
  score: number
  /** Equipped frame SKU. Present only while the shop is on; never anything else about the wallet. */
  frame?: string | null
  /** Only visible for a fresh lobby join with the shop enabled. */
  entrance?: string | null
  lobby_entrance?: string | null
  /** Equipped title badge. Same rule: only while the shop is on. */
  title?: WornTitle | null
}

export type PremiumReactionKind = "chicken" | "donkey" | "croc" | "cat" | "frog" | "rooster"
export type ReactionKind = "pro" | "laugh" | "doubt" | PremiumReactionKind
export interface AnswerReaction { kind: ReactionKind; total: number; mine: boolean }

export interface RevealResult {
  clues_used?: number | null
  reactions?: AnswerReaction[]
  player_id: string
  point_pick: number | null
  answer: string | null
  value: number | null
  distance: number | null
  points: number
  /** المتكرر غلط only */
  normalized?: string | null
  status?: AnswerStatus
  source?: 'system' | 'host' | null
  canonical?: string | null
  /** the accepted answer the system matched, whatever the host decided */
  matched?: string | null
  same_count?: number | null
  /** final question only: the 20 or 0 the player staked */
  stake?: number | null
  /** امشي مع الأغلبية only: votes for this player's option, and how it went */
  votes?: number | null
  outcome?: MajorityOutcome
}

/** majority: with the winners; minority: lost; alone: the only one on an option that lost; no_answer */
export type MajorityOutcome = 'majority' | 'minority' | 'alone' | 'no_answer'

/** accepted = counts; unknown = waiting for the host; rejected = wrong; none = no answer. */
export type AnswerStatus = 'accepted' | 'unknown' | 'rejected' | 'none'
export type ReviewVerdict = 'correct' | 'wrong' | 'auto'

export interface RoundView {
  showing_scores?: boolean
  id: string
  round_number: number
  total_rounds: number
  /** the last wager question, played after the regular rounds */
  is_final: boolean
  /** Current member only. Missing or null for spectators and other rounds. */
  my_final_stake?: 0 | 5 | null
  /** the next step after this reveal is the final wager (المتكرر غلط) */
  next_is_final: boolean
  game_type: GameTypeId
  state: 'ANSWERING' | 'REVEAL' | 'SKIPPED'
  question: {
    prompt: string
    difficulty: 'easy' | 'medium' | 'hard'
    unit?: string
    clues?: string[]
    options?: string[]
  }
  started_at: string
  deadline_at: string
  eligible_count: number
  submitted_count: number
  i_am_eligible: boolean
  my_used_picks: number[]
  /** Prior regular picks for this player. Missing entries have no settled result. */
  my_pick_wins?: Partial<Record<number, boolean>>
  /** what others have submitted so far (both games); only sent once I have submitted myself */
  live_answers?: { player_id: string; answer: string; reactions?: AnswerReaction[] }[]
  my_submission: {
    receipt_id: string
    answer: string
    point_pick: number | null
    idempotency_key: string
    accepted_at: string
  } | null
  /** host only: advisory screen-exit and paste signals for this round */
  incidents?: Incident[]
  reveal?: {
    numeric_target: number | null
    accepted_answers?: string[]
    /** امشي مع الأغلبية only: every option in the round's order, with its votes */
    options?: { text: string; votes: number }[]
    results: RevealResult[]
  }
}

export type IncidentKind = 'left' | 'paste'
export interface Incident { player_id: string; kind: IncidentKind; count: number }

export interface RoomSnapshot {
  server_now: string
  room: {
    id: string
    code: string
    phase: Phase
    game_type: GameTypeId
    settings: RoomSettings
    host_player_id: string | null
    host_intro_at?: string | null
    /** set when the server handed the host role to another player */
    host_transferred_at?: string | null
    state_version: number
    session_number: number
  }
  me: { player_id: string; role: 'host' | 'player'; is_host: boolean }
  players: PlayerView[]
  round: RoundView | null
  wager: WagerView | null
  /**
   * The winners of a match that has just been settled, who wore a victory celebration when it ended, in the order they
   * play. Present only while the room is FINISHED and the match is fresh; null otherwise.
   */
  celebrations?: CelebrationEvent[] | null
}

export interface CelebrationEvent {
  /** Room, session and winner's membership: the same match and winner never produce another id. */
  id: string
  player_id: string
  sku: string
  /** When the server settled the match. */
  at: string
}

/** The final-question wager, while room.phase is WAGER. Stakes of others stay private until the reveal. */
export interface WagerView {
  stage: 'vote' | 'stake'
  available: Difficulty[]
  deadline_at: string
  /** set once the vote closes */
  difficulty: Difficulty | null
  votes: Record<Difficulty, number> | null
  eligible_count: number
  done_count: number
  i_am_eligible: boolean
  eligible_ids?: string[] | null
  locked_ids?: string[] | null
  my_vote: Difficulty | null
  categories?: Partial<Record<Difficulty, string>> | null
  my_stake: 0 | 5 | 20 | null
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

export interface LibraryGame {
  id: string
  name: string
  author: string
  description: string
  cover: string | null
  game_type: GameTypeId
  pack_id: string | null
  pack_name: string | null
  has_extra_packs?: boolean
  pack_status: 'draft' | 'published' | 'archived' | null
  status: 'draft' | 'published' | 'archived'
  updated_at: string
  plays: number
  questions: number
  is_enabled: boolean
  /** a game still in testing, visible to testers only */
  is_testing?: boolean
}

export type GameCard = Pick<LibraryGame,
  'id' | 'name' | 'author' | 'description' | 'cover' | 'game_type' | 'updated_at' | 'plays' | 'questions' | 'is_testing'
>

export type GameForm = Pick<LibraryGame, 'name' | 'author' | 'description' | 'cover' | 'game_type' | 'pack_id' | 'status'> & { id?: string }
export type LibraryPage = { rows: LibraryGame[]; total: number }

export interface ChatMessage {
  id: number
  player_id: string
  display_name: string
  avatar: string
  body: string
  created_at: string
}

export interface ChatState {
  version: number
  /** false when the host closed the chat */
  enabled: boolean
  /** false while a question, wager or locked round is on screen */
  open: boolean
  muted: boolean
  /** host only */
  muted_players: { id: string; display_name: string; avatar: string }[] | null
  /** the latest 60, oldest first */
  messages: ChatMessage[]
}
