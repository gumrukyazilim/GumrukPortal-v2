import { Check } from 'lucide-react'
import type { AracSatiri } from '@/lib/arac'
import { cn } from '@/lib/utils'
import { Rozet } from './rozet'

const GORUNEN = 2

/** Açık araçta eksik evrakın ilk ikisi ve +N; kapalı araçta evrak takibi bittiği için gizli. */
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
  const kalan = eksikler.length - GORUNEN
  return (
    <span title={liste} className={cn('inline-flex items-center gap-1', className)}>
      <span className="sr-only">{liste}</span>
      <span className="contents" aria-hidden="true">
        {eksikler.slice(0, GORUNEN).map((e) => (
          <Rozet key={e.tip} ton={e.suruyor ? 'mavi' : 'sari'} className="px-1.5">
            {e.kisa}
          </Rozet>
        ))}
        {kalan > 0 && (
          <Rozet ton="notr" className="px-1.5">
            +{kalan}
          </Rozet>
        )}
      </span>
    </span>
  )
}
