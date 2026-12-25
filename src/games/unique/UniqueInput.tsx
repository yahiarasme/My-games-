export function UniqueInput({ value, onChange, editable, autoFocus = true }: {
  autoFocus?: boolean
  value: string
  onChange: (v: string) => void
  editable: boolean
}) {
  return (
    <input
      autoFocus={autoFocus}
      id="answer"
      aria-label="إجابتك"
      dir="auto"
      inputMode="text"
      autoComplete="off"
      enterKeyHint="send"
      maxLength={60}
      value={value}
      disabled={!editable}
      onChange={event => onChange(event.target.value)}
      placeholder="اكتب إجابتك"
      className="min-h-11 min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-base placeholder:font-normal placeholder:text-ink-soft"
    />
  )
}
