import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        'min-h-14 w-full rounded-2xl bg-bg px-4 text-lg text-ink ring-1 ring-line outline-none transition',
        'placeholder:text-ink-soft/60 focus:bg-surface focus:ring-2 focus:ring-ink disabled:opacity-60',
        className,
      )}
      {...props}
    />
  )
})
