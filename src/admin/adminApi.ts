import type { GameForm, LibraryPage } from '@/lib/types'
import { getCaptchaToken } from '@/lib/turnstile'
import { createClient } from '@supabase/supabase-js'
import { mirroredAuthStorage } from '@/lib/legacyStorage'
import type {
  AdminQuestion,
  ImportResult,
  Overview,
  CatalogRow,
  ShopStats,
  ClientError,
  FakkaHealth,
  GiftPlayer,
  GiftRow,
  AdminSupport,
  PackRow,
  QuestionFilters,
  QuestionInput,
  QuestionStatus,
  FieldError,
} from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Separate auth session for the admin (own storage key), so signing in as admin
 * never replaces a player's anonymous game identity in the same browser.
 */
export const adminSupabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'not-configured', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'qeshta-admin-auth', storage: mirroredAuthStorage('qeshta-', 'lamma-') },
})

const MESSAGES: Record<string, string> = {
  pack_in_use: 'الحزمة مرتبطة بلعبة. غيّر مصدر أسئلة اللعبة أولًا.',
  admin_only: 'هذا الحساب ليس مشرفًا.',
  not_authenticated: 'سجّل الدخول أولًا.',
  captcha_failed: 'تعذّر التحقق الأمني. حدّث الصفحة وجرّب مرة أخرى.',
  question_in_use: 'هذا السؤال لُعب من قبل فلا يمكن حذفه. أرشفه بدلًا من ذلك.',
  already_exists: 'الاسم مستخدم بالفعل.',
  not_found: 'العنصر غير موجود. ربما حُذف.',
  import_too_large: 'الملف كبير. الحد ١٠٠٠ سؤال في المرة.',
  invalid_name: 'الاسم غير صالح.',
  invalid_price: 'السعر لازم يكون رقم صحيح من ١ إلى ١٠٠٠٠٠.',
  invalid_request: 'طلب غير صالح.',
  invalid_amount: 'المبلغ لازم يكون من ١ إلى ٢٠٠ فكّة.',
  player_not_found: 'اللاعب غير موجود.',
  request_conflict: 'الطلب ده اتبعت قبل كده بمبلغ أو سبب مختلف. حدّث الصفحة.',
  invalid_login: 'البريد أو كلمة المرور غير صحيحة.',
  network: 'تعذّر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.',
  unknown: 'حدث خطأ غير متوقع.',
}

export class AdminError extends Error {
  readonly code: string
  constructor(code: string) {
    super(MESSAGES[code] ?? MESSAGES.unknown)
    this.code = code
  }
}

function toAdminError(err: unknown): AdminError {
  if (err instanceof AdminError) return err
  const m = (err as { message?: string } | null)?.message ?? ''
  if ((err as { code?: string })?.code === '23503') return new AdminError('pack_in_use')
  if (m in MESSAGES) return new AdminError(m)
  if (/captcha/i.test(m)) return new AdminError('captcha_failed')
  if (/invalid login credentials/i.test(m)) return new AdminError('invalid_login')
  if (/fetch|network|load failed/i.test(m)) return new AdminError('network')
  return new AdminError('unknown')
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    const { data, error } = await adminSupabase.rpc(fn, args)
    if (error) throw error
    return data as T
  } catch (err) {
    throw toAdminError(err)
  }
}

export const adminApi = {
  async signIn(email: string, password: string) {
    const captchaToken = await getCaptchaToken()
    const { error } = await adminSupabase.auth.signInWithPassword({ email, password, options: captchaToken ? { captchaToken } : undefined })
    if (error) throw toAdminError(error)
  },
  signOut: () => adminSupabase.auth.signOut(),
  whoami: () => rpc<{ is_admin: boolean; email: string | null }>('admin_whoami'),
  overview: () => rpc<Overview>('admin_overview'),
  listQuestions: (filters: QuestionFilters, limit = 50, offset = 0) =>
    rpc<{ total: number; rows: AdminQuestion[] }>('admin_list_questions', { p_filters: filters, p_limit: limit, p_offset: offset }),
  saveQuestion: (q: QuestionInput) =>
    rpc<{ ok: true; id: string } | { ok: false; errors: FieldError[] }>('admin_upsert_question', { p_question: q }),
  setStatus: (ids: string[], status: QuestionStatus) => rpc<number>('admin_set_question_status', { p_ids: ids, p_status: status }),
  deleteQuestion: (id: string) => rpc<void>('admin_delete_question', { p_id: id }),
  library: (search: string, offset: number) => rpc<LibraryPage>('list_library', { p_search: search, p_offset: offset, p_admin: true }),
  saveGame: (game: GameForm) => rpc<string>('admin_save_game', { p_game: game }),
  listPacks: () => rpc<PackRow[]>('admin_list_packs'),
  savePack: (p: { id?: string; name: string; description?: string; status: QuestionStatus }) =>
    rpc<string>('admin_save_pack', { p_pack: p }),
  deletePack: (id: string) => rpc<void>('admin_delete_pack', { p_id: id }),
  listCatalog: () => rpc<CatalogRow[]>('admin_list_catalog'),
  findPlayers: (q: string) => rpc<GiftPlayer[]>('admin_find_players', { p_query: q }),
  giftFakka: (g: { profile: string; amount: number; reason: string; requestId: string }) =>
    rpc<{ receipt_id: string; balance: number; amount: number }>('admin_gift_fakka', {
      p_profile: g.profile, p_amount: g.amount, p_reason: g.reason, p_request_id: g.requestId,
    }),
  listGifts: () => rpc<GiftRow[]>('admin_list_gifts'),
  support: () => rpc<AdminSupport>('admin_support'),
  saveSupport: (s: { enabled: boolean; payTo: string; goal: number | null }) =>
    rpc<void>('admin_save_support', { p_enabled: s.enabled, p_pay_to: s.payTo, p_goal: s.goal }),
  decideSupport: (id: string, confirm: boolean) => rpc<void>('admin_decide_support', { p_id: id, p_confirm: confirm }),
  fakkaHealth: () => rpc<FakkaHealth>('admin_fakka_health'),
  shopStats: (days: number) => rpc<ShopStats>('admin_shop_stats', { p_days: days }),
  clientErrors: (days: number) => rpc<{ days: number; errors: ClientError[] }>('admin_client_errors', { p_days: days }),
  resolveClientError: (fingerprint: string, resolved: boolean) =>
    rpc<void>('admin_resolve_client_error', { p_fingerprint: fingerprint, p_resolved: resolved }),
  updateCatalogItem: (i: { sku: string; name: string; price: number; active: boolean; sort_order: number }) =>
    rpc<{ sku: string; price: number; version: number; active: boolean }>('admin_update_catalog_item', {
      p_sku: i.sku, p_name: i.name, p_price: i.price, p_active: i.active, p_sort_order: i.sort_order,
    }),
  importQuestions: (rows: QuestionInput[], commit: boolean) =>
    rpc<ImportResult>('admin_import_questions', { p_rows: rows, p_commit: commit }),
}

export function download(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
