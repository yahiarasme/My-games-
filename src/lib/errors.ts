/** Stable error codes raised by the database API (see supabase/migrations). */
const MESSAGES: Record<string, string> = {
  not_authenticated: 'معرفناش ندخّلك كضيف. جرّب تاني.',
  profile_required: 'كمّل بروفايلك الأول.',
  invalid_name: 'اكتب اسم من حرف لـ ٢٤ حرف.',
  invalid_avatar: 'اختار شخصيتك الأول.',
  captcha_failed: 'معرفناش نتأكد إنك مش روبوت. حدّث الصفحة وجرّب تاني.',
  rate_limited: 'واحدة واحدة! استنى دقيقة وجرّب تاني.',
  room_not_found: 'الكود مش مظبوط أو الأوضة اتقفلت. اتأكد من الكود مع صحابك.',
  removed_from_room: 'كبير القعدة خرّجك من الأوضة.',
  game_finished: 'الجيم ده خلص.',
  room_full: 'الأوضة مليانة يا صاحبي، كملنا ٢٠ لاعب.',
  not_a_member: 'إنت لسه مدخلتش الأوضة دي.',
  guest_account: 'الضيف مفيش حساب يتمسح. امسح بيانات المتصفح لو عايز تبدأ من الأول.',
  admin_account: 'حساب الأدمن مينفعش يتمسح من هنا.',
  leave_room_first: 'اخرج من الأوضة الأول وبعدين امسح الحساب.',
  host_only: 'دي بتاعة كبير القعدة بس.',
  admin_only: 'دي للأدمن والمختبرين بس.',
  invalid_amount: 'المبلغ لازم يكون من ١ لـ ٢٠٠ فكّة.',
  already_host: 'إنت كبير القعدة أصلاً.',
  cannot_remove_self: 'مينفعش تشيل نفسك من الأوضة.',
  player_not_found: 'اللاعب ده مبقاش في الأوضة.',
  invalid_phase: 'اللعبة اتغيّرت، حدّثنالك الشاشة.',
  game_unavailable: 'اللعبة دي مبقتش موجودة. اختار غيرها من المكتبة.',
  game_not_supported: 'اللعبة دي لسه منزلتش.',
  invalid_settings: 'راجع إعدادات الأوضة وجرّب تاني.',
  no_questions: 'مفيش أسئلة للعبة دي دلوقتي. جرّب لعبة تانية.',
  question_unavailable: 'السؤال ده مش متاح دلوقتي.',
  round_not_found: 'ملقيناش السؤال ده.',
  not_eligible: 'دخلت في نص السؤال، هتلعب من السؤال الجاي.',
  already_submitted: 'خلاص يا عم وصلت 😂',
  round_closed: 'الوقت خلص قبل ما إجابتك توصل.',
  invalid_point_pick: 'اختار هتلعب على كام الأول.',
  point_pick_used: 'لعبت بالرقم ده قبل كده، اختار غيره.',
  invalid_number: 'اكتب الإجابة بالأرقام.',
  invalid_answer: 'اكتب إجابة من حرف لـ ٦٠ حرف.',
  invalid_choice: 'اختار واحد من الاختيارات.',
  wager_closed: 'وقت الاختيار خلص.',
  review_pending: 'لسه فيه إجابات مستنية حكمك.',
  invalid_request: 'الطلب ده منفعش. جرّب تاني.',
  invalid_message: 'اكتب رسالة من حرف لـ ٢٠٠ حرف.',
  chat_disabled: 'كبير القعدة قفل الشات.',
  chat_muted: 'كبير القعدة كتمك في الشات.',
  chat_closed: 'الشات بيفتح بعد ما الإجابات تبان.',
  chat_rate_limited: 'براحة شوية! استنى ثواني وابعت تاني.',
  insufficient_balance: 'رصيدك مش كفاية.',
  request_conflict: 'الطلب ده اتبعت قبل كده بحاجة تانية. جرّب من الأول.',
  price_changed: 'السعر اتغيّر. راجع السعر الجديد وأكّد تاني.',
  already_owned: 'ده بتاعك خلاص.',
  not_owned: 'لازم تشتريه الأول.',
  item_unavailable: 'ده مش متاح دلوقتي.',
  invalid_slot: 'مكان الستيكر ده مش موجود.',
  duplicate_sticker: 'الستيكر ده لابسه في مكان تاني.',
  equipment_changed: 'ستيكراتك اتغيّرت. حدّثنالك الشاشة وجرّب تاني.',
  sticker_not_equipped: 'الستيكر ده مش من التلاتة اللي لابسهم دلوقتي. حدّثنا ستيكراتك، اختار منهم.',
  shop_disabled: 'الكشك لسه مفتحش.',
  ads_disabled: 'الإعلانات مش متاحة دلوقتي.',
  ad_limit: 'خلّصت إعلانات النهارده.',
  ad_unverified: 'لسه بنراجع الإعلان.',
  already_doubled: 'المكافأة دي اتضاعفت قبل كده.',
  message_not_found: 'الرسالة دي اتمسحت.',
  network: 'النت بيقطّع. اتأكد من الاتصال وجرّب تاني.',
  not_configured: 'اللعبة لسه مش متوصّلة بقاعدة البيانات.',
  unknown: 'حاجة عطّلت عندنا. جرّب تاني.',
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
  if (/captcha/i.test(message)) return new ApiError('captcha_failed')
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
