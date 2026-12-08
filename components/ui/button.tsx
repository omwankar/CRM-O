import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[14px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-brand/25",
  {
    variants: {
      variant: {
        default: 'border border-brand bg-brand text-white hover:bg-brand-hover',
        destructive:
          'border border-destructive bg-destructive text-white hover:bg-destructive/90',
        outline:
          'border border-line-strong bg-white text-ink hover:bg-ground',
        secondary:
          'border border-line-strong bg-white text-ink hover:bg-ground',
        ghost:
          'border border-transparent bg-transparent text-ink-muted hover:bg-ground hover:text-ink',
        link: 'text-brand underline-offset-4 hover:underline hover:text-brand-hover',
      },
      size: {
        default: 'min-h-11 px-4 has-[>svg]:px-3',
        sm: 'min-h-[34px] rounded-lg gap-1.5 px-3 text-[13px] has-[>svg]:px-2.5',
        lg: 'min-h-11 px-6 has-[>svg]:px-4',
        icon: 'size-11',
        'icon-sm': 'size-[34px]',
        'icon-lg': 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : 'button'

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
