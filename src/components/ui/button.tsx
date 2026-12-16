import { cva, type VariantProps } from 'class-variance-authority'
import { motion, type HTMLMotionProps } from 'motion/react'
import { forwardRef } from 'react'
import { cn } from '@/lib/cn'

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 rounded-2xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        // Dark text on orange: white on #FF8243 fails contrast (plan.md §16).
        primary: 'bg-primary text-ink hover:bg-primary-strong',
        dark: 'bg-ink text-white hover:bg-ink/90',
        secondary: 'bg-surface text-ink ring-1 ring-line hover:bg-bg',
        ghost: 'text-ink-soft hover:bg-ink/5',
      },
      size: {
        lg: 'min-h-14 px-6 text-lg',
        md: 'min-h-12 px-5 text-base',
        sm: 'min-h-11 px-4 text-sm',
        icon: 'size-11',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'lg' },
  },
)

export type ButtonProps = HTMLMotionProps<'button'> & VariantProps<typeof buttonVariants>

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, type = 'button', ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={props.disabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 600, damping: 30 }}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  )
})
