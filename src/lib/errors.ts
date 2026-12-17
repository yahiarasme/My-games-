/** Stable error codes raised by the database API (see supabase/migrations). */
const MESSAGES: Record<string, string> = {
  not_authenticated: 'تعذّر تسجيل دخولك كضيف. حاول مرة أخرى.',
  profile_required: 'كمّل ملفك الشخصي الأول.',
  invalid_name: 'اكتب اسمًا من حرف إلى ٢٤ حرفًا.',
  invalid_avatar: 'اختر صورة رمزية.',
  rate_limited: 'محاولات كثيرة في وقت قصير. انتظر دقيقة ثم حاول.',
  room_not_found: 'لم نجد غرفة بهذا الرمز، أو انتهت صلاحيتها.',
  removed_from_room: 'أخرجك المضيف من هذه الغرفة.',
  game_finished: 'انتهت اللعبة في هذه الغرفة.',
  room_full: 'الغرفة ممتلئة (٢٠ لاعبًا).',
  not_a_member: 'لست عضوًا في هذه الغرفة.',
  host_only: 'هذا الإجراء للمضيف فقط.',
  invalid_phase: 'حالة اللعبة تغيّرت. حدّثنا الشاشة.',
  game_unavailable: 'اللعبة لم تعد متاحة. ارجع للمكتبة واختر لعبة أخرى.',
  game_not_supported: 'هذه اللعبة غير متاحة بعد.',
  invalid_settings: 'إعدادات غير صالحة.',
  no_questions: 'لا توجد أسئلة متاحة لهذه اللعبة حاليًا. جرّب لعبة أخرى.',
  question_unavailable: 'السؤال غير متاح.',
  round_not_found: 'الجولة غير موجودة.',
  not_eligible: 'انضممت أثناء الجولة، ستلعب من الجولة القادمة.',
  already_submitted: 'أرسلت إجابتك لهذه الجولة بالفعل.',
  round_closed: 'انتهى وقت الجولة قبل وصول إجابتك.',
  invalid_point_pick: 'اختر قيمة النقاط قبل الإرسال.',
  point_pick_used: 'استخدمت هذه القيمة من قبل. اختر قيمة أخرى.',
  invalid_number: 'اكتب رقمًا صحيحًا.',
  invalid_answer: 'اكتب إجابة من حرف إلى ٦٠ حرفًا.',
  wager_closed: 'انتهى وقت الاختيار.',
  review_pending: 'باقي إجابات محتاجة حكمك قبل الجولة التالية.',
  invalid_request: 'طلب غير صالح.',
  network: 'الاتصال متقطع. سنحاول مرة أخرى تلقائيًا.',
  not_configured: 'التطبيق غير مربوط بقاعدة البيانات بعد.',
  unknown: 'حدث خطأ غير متوقع. حاول مرة أخرى.',
}

export class ApiError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
  get isNetwork() {
    return this.code === 'network'
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err
  const e = err as { message?: string; code?: string; name?: string } | null
  const message = e?.message ?? ''
  if (message in MESSAGES) return new ApiError(message)
  if (
    (typeof navigator !== 'undefined' && !navigator.onLine) ||
    /fetch|network|load failed|timeout/i.test(message) ||
    e?.name === 'AbortError'
  ) {
    return new ApiError('network')
  }
  return new ApiError('unknown')
}

export function errorMessage(err: unknown): string {
  return MESSAGES[toApiError(err).code] ?? MESSAGES.unknown
}
