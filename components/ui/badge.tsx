import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex w-fit items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 py-[3px] text-[12px] font-medium shrink-0 [&>svg]:size-3 [&>svg]:pointer-events-none overflow-hidden border border-transparent',
  {
    variants: {
      variant: {
        default: 'bg-brand text-white',
        secondary: 'bg-[#EEF0F3] text-[#3A404C]',
        destructive: 'bg-[#FDECEA] text-[#A8201A]',
        outline: 'border-line text-ink-2 bg-white',
        amber: 'bg-[#FDF1DC] text-[#7A4A00]',
        red: 'bg-[#FDECEA] text-[#A8201A]',
        green: 'bg-[#E3F4EA] text-[#0B6B3F]',
        blue: 'bg-[#E8EEFC] text-[#1A44B8]',
        teal: 'bg-[#DDF3EF] text-[#0B5A50]',
        gray: 'bg-[#EEF0F3] text-[#3A404C]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'span'

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
