import { Card } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import type { GameOptions } from '@/lib/types'

const ROUND_OPTIONS = [3, 5, 10, 20]
const DIFFICULTIES = [
  { id: 'easy', label: 'سهل' },
  { id: 'medium', label: 'متوسط' },
  { id: 'hard', label: 'صعب' },
] as const

/** Multi-select chips; nothing selected means "all". */
function MultiChips({
  label,
  options,
  selected,
  disabled,
  onChange,
}: {
  label: string
  options: { id: string; label: string; count?: number }[]
  selected: string[]
  disabled: boolean
  onChange: (v: string[]) => void
}) {
  const all = selected.length === 0
  const chip = (active: boolean) =>
    cn(
      'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 transition disabled:opacity-60',
      active ? 'bg-ink text-white ring-ink' : 'bg-surface ring-control hover:bg-bg',
    )
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-ink-soft">{label}</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled} aria-pressed={all} className={chip(all)} onClick={() => onChange([])}>
          الكل
        </button>
        {options.map((o) => {
          const on = selected.includes(o.id)
          return (
            <button
              key={o.id}
              type="button"
              disabled={disabled}
              aria-pressed={on}
              className={chip(on)}
              onClick={() => onChange(on ? selected.filter((x) => x !== o.id) : [...selected, o.id])}
            >
              {o.label}
              {o.count !== undefined && <span className="num text-xs opacity-70">{o.count}</span>}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
const SECOND_OPTIONS = [20, 30, 45, 60]

function Chips({
  label,
  options,
  value,
  suffix,
  disabled,
  onPick,
}: {
  label: string
  options: number[]
  value: number
  suffix: string | ((value: number) => string)
  disabled: boolean
  onPick: (v: number) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-ink-soft">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            disabled={disabled}
            aria-pressed={value === o}
            onClick={() => onPick(o)}
            className={cn(
              'min-h-11 min-w-14 flex-1 rounded-xl px-1 text-sm font-semibold ring-1 transition disabled:opacity-60',
              value === o ? 'bg-ink text-white ring-ink' : 'bg-surface ring-control hover:bg-bg',
            )}
          >
            <span className="num">{o}</span> {typeof suffix === 'function' ? <span className="sr-only">{suffix(o)}</span> : suffix}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function GameOptionsForm({
  count,
  options,
  onChange,
  disabled,
}: {
  count: number
  options: GameOptions
  onChange: (options: GameOptions) => void
  disabled: boolean
}) {
  const available = Math.min(count, Math.max(...ROUND_OPTIONS))
  const rounds = [...new Set([...ROUND_OPTIONS.filter((n) => n <= available), available, options.rounds])].sort(
    (a, b) => a - b,
  )
  return (
    <Card className="flex flex-col gap-5">
      <Chips
        label="عدد الجولات"
        options={rounds}
        value={options.rounds}
        suffix={(n) => n > 10 ? 'جولة' : 'جولات'}
        disabled={disabled}
        onPick={(rounds) => onChange({ ...options, rounds })}
      />
      <Chips
        label="وقت الإجابة"
        options={SECOND_OPTIONS}
        value={options.seconds}
        suffix="ث"
        disabled={disabled}
        onPick={(seconds) => onChange({ ...options, seconds })}
      />
      <MultiChips
        label="الصعوبة"
        options={DIFFICULTIES.map((d) => ({ ...d }))}
        selected={options.difficulties}
        disabled={disabled}
        onChange={(difficulties) => onChange({ ...options, difficulties })}
      />
      <p className="text-xs leading-relaxed text-ink-soft">
        لكل لاعب قيم من 1 إلى {options.rounds}. كل قيمة تُستخدم مرة واحدة. إذا لم تختر أو لم تُجب، تُستخدم أقل قيمة متبقية.
      </p>
    </Card>
  )
}
