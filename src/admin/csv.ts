import type { AdminQuestion, QuestionInput } from './types'

/** RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF/LF, UTF-8 BOM. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"' && field === '') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) || /^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** CSV with a UTF-8 BOM so Excel opens Arabic text correctly. */
export function toCsv(rows: string[][]): string {
  return '﻿' + rows.map((r) => r.map(escapeCell).join(',')).join('\r\n') + '\r\n'
}

export const CSV_COLUMNS = [
  'game_type',
  'question',
  'difficulty',
  'status',
  'pack',
  'numeric_target',
  'numeric_unit',
  'accepted_answers',
  'aliases',
  'options',
  'source',
] as const

const split = (v: string | undefined, sep: string) =>
  (v ?? '')
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean)

/**
 * Multi-value cells:
 *   accepted_answers  مصر|السعودية
 *   aliases           مصر=جمهورية مصر;ام الدنيا|السعودية=المملكة
 *   options           شاي|قهوة|ولا حاجة
 */
export function rowToQuestion(header: string[], cells: string[]): QuestionInput {
  const get = (name: string) => {
    const i = header.indexOf(name)
    return i >= 0 ? (cells[i] ?? '').trim() : ''
  }
  const aliasMap = new Map<string, string[]>()
  for (const part of split(get('aliases'), '|')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    aliasMap.set(part.slice(0, eq).trim(), split(part.slice(eq + 1), ';'))
  }
  const answers = split(get('accepted_answers'), '|')
  return {
    game_type: get('game_type'),
    prompt: get('question') || get('prompt'),
    difficulty: get('difficulty'),
    status: get('status') || 'draft',
    pack: get('pack') || undefined,
    numeric_target: get('numeric_target') || undefined,
    numeric_unit: get('numeric_unit') || undefined,
    accepted_answers: answers.length ? answers.map((a) => ({ answer: a, aliases: aliasMap.get(a) ?? [] })) : undefined,
    options: get('options') ? split(get('options'), '|') : undefined,
    source: get('source') || undefined,
  }
}

export function csvToQuestions(text: string): { header: string[]; rows: QuestionInput[]; missing: string[] } {
  const table = parseCsv(text)
  if (table.length === 0) return { header: [], rows: [], missing: ['game_type', 'question'] }
  const header = table[0].map((h) => h.trim().toLowerCase())
  const missing = ['game_type', 'difficulty'].filter((c) => !header.includes(c))
  if (!header.includes('question') && !header.includes('prompt')) missing.push('question')
  return { header, rows: table.slice(1).map((r) => rowToQuestion(header, r)), missing }
}

export function questionsToCsv(rows: AdminQuestion[]): string {
  const body = rows.map((q) => [
    q.game_type,
    q.prompt,
    q.difficulty,
    q.status,
    q.pack_name ?? '',
    q.numeric_target === null || q.numeric_target === undefined ? '' : String(q.numeric_target),
    q.numeric_unit ?? '',
    (q.accepted_answers ?? []).map((a) => a.answer).join('|'),
    (q.accepted_answers ?? [])
      .filter((a) => a.aliases.length)
      .map((a) => `${a.answer}=${a.aliases.join(';')}`)
      .join('|'),
    (q.options ?? []).join('|'),
    q.source ?? '',
  ])
  return toCsv([[...CSV_COLUMNS], ...body])
}

export const TEMPLATE_CSV = toCsv([
  [...CSV_COLUMNS],
  ['closest', 'كم عدد سور القرآن الكريم؟', 'easy', 'published', '', '114', 'سورة', '', '', '', 'المصحف الشريف'],
  ['unique_answer', 'اذكر دولة عربية', 'easy', 'draft', '', '', '', 'مصر|السعودية|الأردن', 'مصر=جمهورية مصر العربية|السعودية=المملكة العربية السعودية;المملكة', '', ''],
  ['common', 'إيه المشترك بين الكلمات دي؟', 'easy', 'draft', 'طلّع المشترك – الدفعة الأولى', '', '', 'فاكهة', '', 'تفاح|موز|برتقال|عنب', ''],
  ['who_am_i', 'كنت بشيل النوى على راسي من أرض جوزي لحد البيت.', 'medium', 'draft', 'أنا مين؟ · شخصيات إسلامية', '', '', 'أسماء بنت أبي بكر', 'أسماء بنت أبي بكر=أسماء;أسماء بنت أبو بكر;ذات النطاقين', 'صحابية|كنت بعجن وجاراتي من الأنصار بيخبزوا لي.|أبويا بعت لي خادم فارتحت من رعاية الفرس.|ولدت ابني في قباء وأنا جاية مهاجرة من مكة.|جوزي الزبير بن العوام كان عنده فرس بعلفه بنفسي.|ابني أول مولود للمهاجرين في المدينة بعد الهجرة.|شقّيت نطاقي عشان أربط سفرة الهجرة.|جهزت زاد الهجرة للنبي ﷺ وأبويا الصدّيق.|لقبي ذات النطاقين.', 'البخاري 3907، 3909، 5224'],
  ['majority', 'أفضل وجبة في اليوم؟', 'easy', 'draft', 'أسئلة خفيفة', '', '', '', '', 'الفطار|الغدا|العشا', ''],
])
