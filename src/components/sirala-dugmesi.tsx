import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export function SiralaDugmesi({ yon, onClick, title, className, children }: {
  yon: false | 'asc' | 'desc'
  onClick?: (e: unknown) => void
  title?: string
  className?: string
  children: ReactNode
}) {
  const Ikon = yon === 'asc' ? ArrowUp : yon === 'desc' ? ArrowDown : ArrowUpDown
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        yon && 'text-foreground',
        className,
      )}
    >
      {children}
      <Ikon className={cn('size-3', !yon && 'opacity-40')} aria-hidden="true" />
    </button>
  )
}
