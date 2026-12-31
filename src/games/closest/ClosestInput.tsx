import { formatNumber, isYearUnit, parseAnswerNumber } from '@/lib/numbers'

export function ClosestInput({ value, onChange, editable, unit }: {
  value: string
  onChange: (v: string) => void
  editable: boolean
  unit?: string
}) {
  const parsed = parseAnswerNumber(value)
  const negative = /^\s*[-−]/.test(value)
  // Phone number pads (iOS decimal pad, some Android keyboards) have no minus
  // key, so years before 1 AD / 1 AH need this toggle.
  const toggleSign = () => onChange(negative ? value.replace(/^\s*[-−]/, '') : `-${value.trimStart()}`)
  return (
    <>
      <button
        type="button"
        onClick={toggleSign}
        disabled={!editable}
        aria-label={negative ? 'إلغاء السالب' : 'خلّيها بالسالب'}
        aria-pressed={negative}
        className="num grid size-11 shrink-0 place-items-center rounded-lg text-xl font-bold text-ink-soft ring-1 ring-line aria-pressed:bg-ink aria-pressed:text-bg disabled:opacity-50"
      >
        ±
      </button>
      <input
        autoFocus
        id="answer"
        aria-label={unit ? `إجابتك (${unit})` : 'إجابتك'}
        aria-describedby="answer-hint"
        dir="ltr"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="send"
        maxLength={20}
        value={value}
        disabled={!editable}
        onChange={event => onChange(event.target.value)}
        placeholder="0"
        className="num min-h-11 min-w-0 flex-1 bg-transparent text-center text-2xl font-bold outline-none placeholder:text-ink-soft"
      />
      {unit && <span className="max-w-1/3 text-sm wrap-anywhere text-ink-soft">{unit}</span>}
      <span id="answer-hint" className="sr-only">{value && parsed !== null ? formatNumber(parsed, { grouping: !isYearUnit(unit) }) : ''}</span>
    </>
  )
}
