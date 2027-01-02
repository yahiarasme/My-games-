import type { TreatId } from '@/support/treats'
import type { GameTypeId } from '@/lib/types'

export type QuestionStatus = 'draft' | 'published' | 'archived'
export type Difficulty = 'easy' | 'medium' | 'hard'

export interface AcceptedAnswer {
  answer: string
  aliases: string[]
}

/** Shape sent to admin_upsert_question / admin_import_questions. Validated on the server. */
export interface QuestionInput {
  id?: string
  game_type: string
  prompt: string
  difficulty: string
  status?: string
  pack_id?: string | null
  pack?: string
  numeric_target?: string
  numeric_unit?: string
  accepted_answers?: AcceptedAnswer[]
  options?: string[]
  source?: string
}

export interface AdminQuestion {
  id: string
  game_type: GameTypeId
  prompt: string
  difficulty: Difficulty
  status: QuestionStatus
  numeric_unit: string | null
  options: string[] | null
  source: string | null
  pack_id: string | null
  pack_name: string | null
  numeric_target: number | null
  accepted_answers: AcceptedAnswer[] | null
  times_played: number
  created_at: string
  updated_at: string
}

export interface FieldError {
  field: string
  message: string
  row?: number
}

export interface PackRow {
  id: string
  name: string
  description: string | null
  status: QuestionStatus
  questions: number
  published: number
  updated_at: string
}

export interface Overview {
  games: { id: GameTypeId; name: string; input_type: string; is_enabled: boolean; published: number; draft: number; archived: number }[]
  packs: number
  rooms_24h: number
  players_24h: number
}

export interface ImportResult {
  total: number
  valid: number
  errors: FieldError[]
  new_packs: string[]
  imported: number
}

export interface QuestionFilters {
  search?: string
  game_type?: string
  status?: string
  difficulty?: string
  pack_id?: string
  id?: string
}

export const STATUS_LABEL: Record<QuestionStatus, string> = { draft: 'مسودة', published: 'منشور', archived: 'مؤرشف' }
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' }
export const FIELD_LABEL: Record<string, string> = {
  game_type: 'اللعبة',
  prompt: 'السؤال',
  difficulty: 'الصعوبة',
  status: 'الحالة',
  pack: 'الحزمة',
  numeric_target: 'الإجابة الرقمية',
  numeric_unit: 'الوحدة',
  accepted_answers: 'الإجابات المقبولة',
  aliases: 'الصيغ البديلة',
  options: 'الخيارات',
  source: 'المصدر',
}

export interface CatalogRow {
  sku: string
  slot: string
  name: string
  tier: 'standard' | 'premium'
  price: number
  version: number
  active: boolean
  sort_order: number
  updated_at: string
  owners: number
  equipped: number
  /** Premium stickers only: how many players wear it in slot 1, 2 and 3 (counts, never identities). */
  equipped_slots: Record<'1' | '2' | '3', number> | null
}

export interface ShopStatsItem {
  sku: string
  slot: string
  name: string
  price: number
  active: boolean
  owners: number
  paid_sales: number
  revenue: number
  sales_period: number
  revenue_period: number
  last_sale_at: string | null
  equipped: number
  /** Celebrations only: how many wins played it. */
  times_shown: number | null
}

export interface ShopStats {
  days: number
  totals: { paid_sales: number; revenue: number; buyers: number; paid_sales_period: number; revenue_period: number; buyers_period: number }
  items: ShopStatsItem[]
  daily: { day: string; sales: number; revenue: number }[]
}

export interface FakkaHealth {
  last_run_at: string | null
  monitor_stale: boolean
  webhook_set: boolean
  open: { kind: string; opened_at: string; last_seen_at: string; detail: Record<string, unknown> }[]
  recent: { kind: string; opened_at: string; resolved_at: string }[]
}

export interface ClientError {
  fingerprint: string
  source: 'window' | 'promise' | 'react' | 'api'
  message: string
  stack: string | null
  route: string | null
  build: string | null
  user_agent: string | null
  first_at: string
  last_at: string
  hits: number
  players: number
  resolved: boolean
}

export interface GiftPlayer {
  id: string
  display_name: string
  avatar: string
  created_at: string
  is_guest: boolean
  email: string | null
  balance: number
  matches: number
  last_active: string | null
}

export interface SupportTransfer {
  id: string
  treat: TreatId
  amount: number
  status: 'pending' | 'confirmed' | 'rejected'
  created_at: string
  decided_at: string | null
  display_name: string | null
}

export interface AdminSupport {
  enabled: boolean
  pay_to: string
  goal: number | null
  raised: number
  supporters: number
  transfers: SupportTransfer[]
}

export interface GiftRow {
  receipt_id: string
  profile_id: string
  display_name: string | null
  avatar: string | null
  amount: number
  reason: string | null
  event_at: string
}
