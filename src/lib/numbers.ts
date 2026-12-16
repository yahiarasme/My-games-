const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹'

/** Converts Arabic-Indic / Persian digits and the Arabic decimal mark to ASCII. */
export function normalizeDigits(input: string): string {
  let out = ''
  for (const ch of input) {
    const a = ARABIC_INDIC.indexOf(ch)
    const p = PERSIAN.indexOf(ch)
    if (a >= 0) out += String(a)
    else if (p >= 0) out += String(p)
    else if (ch === '٫') out += '.'
    else if (ch === '−') out += '-'
    else out += ch
  }
  return out
}

/**
 * Mirrors app_private.parse_number on the server, so the client can reject
 * obviously invalid input before sending. The server remains authoritative.
 */
export function parseAnswerNumber(input: string): number | null {
  const cleaned = normalizeDigits(input).replace(/[\s,٬_]/g, '')
  if (!/^-?\d{1,15}(\.\d{1,6})?$/.test(cleaned)) return null
  return Number(cleaned)
}

const formatter = new Intl.NumberFormat('ar-EG-u-nu-latn', { maximumFractionDigits: 6 })

export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? formatter.format(n) : String(value)
}
