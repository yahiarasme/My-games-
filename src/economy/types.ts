/** Shapes returned by the Fakka RPCs (see supabase/migrations 42, 44, 47, 48 and 52). */
export interface WalletEntry {
  receipt_id: string
  seq: number
  kind: 'match' | 'ad' | 'purchase' | 'correction'
  delta: number
  components: Record<string, number | string>
  doubleable: number
  doubled: boolean
  balance_after: number
  sku: string | null
  price: number | null
  event_at: string
  posted_at: string
}
export interface WalletSnapshot { unlimited?: boolean; balance: number; entries: WalletEntry[]; next_cursor: number | null }

export interface DailyLimits {
  day: string
  reset_at: string
  games: { used: number; limit: number; remaining: number }
  wins: { used: number; limit: number; remaining: number }
  ads: { used: number; reserved: number; limit: number; remaining: number }
}

export interface CatalogItem {
  sku: string
  slot: 'frame' | 'title' | 'reaction' | 'entrance' | 'celebration'
  name: string
  tier: 'standard' | 'premium'
  price: number
  version: number
  owned: boolean
  equipped: boolean
}
export interface CatalogSnapshot { unlimited?: boolean; balance: number; items: CatalogItem[]; equipped: { frame: string | null; title: string | null; entrance?: string | null; celebration?: string | null } }
export interface PurchaseResult {
  replayed: boolean
  sku: string
  balance: number
  receipt: { receipt_id: string; seq: number | null; delta: number; price: number; balance_after: number; posted_at: string }
}
export interface EquipResult { equipped: { frame: string | null; title: string | null; entrance?: string | null; celebration?: string | null } }

export type MatchReward =
  | { state: 'none' }
  | { state: 'ineligible' | 'pending'; session: number }
  | {
      state: 'settled'; session: number; rank: number
      base: number; victory: number; welcome: number; doubleable: number; total: number
      receipt_id: string | null; doubled: boolean; seq: number | null; balance_after: number | null; settled_at: string
    }

export type AdPlacement = 'direct' | 'double'
export interface AdAttempt {
  attempt_id: string
  placement: AdPlacement
  receipt_id: string | null
  amount: number
  provider: string
  confirm: 'callback' | 'client'
  status: 'reserved' | 'credited' | 'canceled' | 'expired'
  expires_at: string
  balance: number
}
export type AdsState = { enabled: false } | { enabled: true; amount: number; limit: number; remaining: number; open: AdAttempt[] }
