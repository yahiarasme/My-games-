import { formatNumber, parseAnswerNumber } from '@/lib/numbers'

export function ClosestInput({ value, onChange, editable, unit }: {
  value: string
  onChange: (v: string) => void
  editable: boolean
  unit?: string
}) {
  const parsed = parseAnswerNumber(value)
  return (
    <>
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
      <span id="answer-hint" className="sr-only">{value && parsed !== null ? formatNumber(parsed) : ''}</span>
    </>
  )
}
