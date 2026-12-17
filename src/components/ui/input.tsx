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
        'min-h-14 w-full rounded-xl bg-surface px-4 text-lg text-ink ring-1 ring-control outline-none transition',
        'placeholder:text-ink-soft focus:bg-surface focus:ring-2 focus:ring-ink disabled:opacity-60',
        className,
      )}
      {...props}
    />
  )
})
