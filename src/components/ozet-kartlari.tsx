import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface OzetKarti<F extends string> {
  filtre: F
  baslik: string
  sayi: number
  alt: string
  ikon: LucideIcon
  renk: string
}

/** Tıklanınca listeyi süzen sayı kartları; seçili karta yeniden basmak süzgeci kaldırır. */
export function OzetKartlari<F extends string>({ kartlar, secili, onSec }: {
  kartlar: OzetKarti<F | 'tumu'>[]
  secili: F | 'tumu'
  onSec: (f: F | 'tumu') => void
}) {
  return (
    <section aria-label="Özet" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {kartlar.map(({ filtre, baslik, sayi, alt, ikon: Ikon, renk }) => (
        <button
          key={filtre}
          type="button"
          aria-pressed={secili === filtre}
          onClick={() => onSec(secili === filtre ? 'tumu' : filtre)}
          className={cn(
            'flex min-w-0 cursor-pointer flex-col rounded-xl border bg-card p-4 text-left transition-colors outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring',
            secili === filtre && 'border-primary ring-1 ring-primary hover:border-primary',
          )}
        >
          <span className="flex items-start justify-between gap-2 text-sm text-muted-foreground">
            {baslik}
            <Ikon className={cn('mt-0.5 size-4 shrink-0', renk)} aria-hidden="true" />
          </span>
          <span className="mt-2 block text-3xl font-semibold tracking-tight">{sayi}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{alt}</span>
        </button>
      ))}
    </section>
  )
}
