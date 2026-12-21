import { Check } from 'lucide-react'
import type { AracSatiri } from '@/lib/arac'
import { cn } from '@/lib/utils'
import { Rozet } from './rozet'

/** Açık araçta eksik evrakın tamamı, sığmazsa alt satıra geçer; kapalı araçta evrak takibi bittiği için gizli. */
export function EksikEvrak({ satir, className }: { satir: AracSatiri; className?: string }) {
  if (!satir.acik) return null

  const { eksikler } = satir
  if (eksikler.length === 0) {
    return (
      <span className={cn('inline-flex items-center gap-1 text-xs text-muted-foreground', className)}>
        <Check className="size-3" aria-hidden="true" /> Tamam
      </span>
    )
  }

  const liste = `Eksik evrak (${eksikler.length}): ${eksikler.map((e) => e.ad).join(', ')}`
  return (
    <span title={liste} className={cn('flex max-w-64 flex-wrap items-center gap-1', className)}>
      <span className="sr-only">{liste}</span>
      <span className="contents" aria-hidden="true">
        {eksikler.map((e) => (
          <Rozet key={e.tip} ton={e.suruyor ? 'mavi' : 'sari'} className="px-1.5">
            {e.kisa}
          </Rozet>
        ))}
      </span>
    </span>
  )
}
