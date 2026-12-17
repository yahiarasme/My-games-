import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { DIFFICULTY_LABEL, STATUS_LABEL, type Difficulty, type QuestionStatus } from './types'

/** Small admin-only building blocks on top of the game's tokens. */

export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label: string
  error?: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-sm font-medium text-ink-soft">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="text-sm text-error">
          {error}
        </span>
      ) : hint ? (
        <span className="text-xs text-ink-soft">{hint}</span>
      ) : null}
    </label>
  )
}

const control =
  'min-h-11 w-full rounded-xl bg-surface px-3 text-base text-ink ring-1 ring-control outline-none transition focus:ring-2 focus:ring-ink disabled:opacity-60'

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, 'pe-8', className)} {...props} />
}

export function TextInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} {...props} />
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, 'min-h-24 py-2 leading-relaxed', className)} {...props} />
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl bg-bg p-1 ring-1 ring-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 rounded-lg px-3 text-sm font-semibold transition',
            value === o.value ? 'bg-ink text-white' : 'text-ink-soft hover:bg-surface',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

const STATUS_STYLE: Record<QuestionStatus, string> = {
  published: 'bg-success/20 text-ink',
  draft: 'bg-reward/30 text-ink',
  archived: 'bg-ink/10 text-ink-soft',
}

export function StatusChip({ status }: { status: QuestionStatus }) {
  return <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', STATUS_STYLE[status])}>{STATUS_LABEL[status]}</span>
}

export function DifficultyChip({ difficulty }: { difficulty: Difficulty }) {
  return <span className="rounded-full bg-bg px-2 py-0.5 text-xs ring-1 ring-line">{DIFFICULTY_LABEL[difficulty]}</span>
}

export function Banner({ tone = 'info', children }: { tone?: 'info' | 'error' | 'success'; children: ReactNode }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-xl px-4 py-3 text-sm',
        tone === 'error' && 'bg-(--error-surface) text-error',
        tone === 'success' && 'bg-(--success-surface) text-success',
        tone === 'info' && 'bg-(--sky)/20 text-(--color-info)',
      )}
    >
      {children}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-surface p-8 text-center text-ink-soft ring-1 ring-line">{children}</p>
}
