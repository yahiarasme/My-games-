import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

/** One tap picks an option; it stays changeable until the answer is sent. */
export function MajorityInput({ options, value, onChange, editable }: {
  options: string[]
  value: string
  onChange: (v: string) => void
  editable: boolean
}) {
  return (
    <fieldset disabled={!editable} className="min-w-0">
      <legend className="mb-2 text-sm text-ink-soft">اختار اللي تتوقع أغلب الشلة هتختاره</legend>
      <div role="radiogroup" aria-label="الاختيارات" className="flex flex-col gap-2">
        {options.map(option => {
          const selected = value === option
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onMouseDown={event => event.preventDefault()}
              onClick={() => onChange(option)}
              className={cn(
                'flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-4 py-2 text-start text-base font-bold transition-colors motion-reduce:transition-none',
                selected ? 'border-ink bg-ink text-white' : 'border-(--control-border) bg-surface text-ink',
                'disabled:opacity-70',
              )}
            >
              <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2',
                selected ? 'border-white bg-white text-ink' : 'border-line')}>
                {selected && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <bdi className="min-w-0 flex-1 wrap-anywhere">{option}</bdi>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
