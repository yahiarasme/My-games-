import { Card } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import type { GameOptions } from '@/lib/types'

const ROUND_OPTIONS = [3, 5, 10, 20]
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
  who = false,
  count,
  options,
  onChange,
  disabled,
}: {
  who?: boolean
  count: number
  options: GameOptions
  onChange: (options: GameOptions) => void
  disabled: boolean
}) {
  const available = Math.min(count, Math.max(...ROUND_OPTIONS))
  const rounds = [...new Set([...ROUND_OPTIONS.filter((n) => n <= available && (!who || n >= 5)), available, options.rounds])].sort(
    (a, b) => a - b,
  )
  return (
    <Card className="flex flex-col gap-5">
      <Chips
        label="عدد الأسئلة"
        options={rounds}
        value={options.rounds}
        suffix={(n) => n < 3 || n > 10 ? 'سؤال' : 'أسئلة'}
        disabled={disabled}
        onPick={(rounds) => onChange({ ...options, rounds })}
      />
      <Chips
        label="وقت الإجابة"
        options={who ? SECOND_OPTIONS.slice(1) : SECOND_OPTIONS}
        value={options.seconds}
        suffix="ث"
        disabled={disabled}
        onPick={(seconds) => onChange({ ...options, seconds })}
      />
      <p className="text-xs leading-relaxed text-ink-soft">
        {who ? 'كل لاعب بيكشف تلميحاته بنفسه. جاوب من الأول تكسب ٣، التاني نقطتين، التالت نقطة. في الحسم اختار تخاطر بـ٥ نقاط أو تلعب على صفر.' : <>
        معاك الأرقام من 1 لـ {options.rounds}. كل رقم مرة واحدة. لو ماختارتش أو مجاوبتش، هناخد أصغر رقم فاضلك.</>}
      </p>
    </Card>
  )
}
