import type { AracSatiri } from '@/lib/arac'
import { tarihGoster } from '@/lib/bicim'
import { cn } from '@/lib/utils'
import { DurumRozeti } from './rozet'
import { SasiNo } from './sasi-no'

/** Tıklanınca araç kartını açan kısa araç listesi; açık araçlar üstte. */
export function AracListesi({ araclar, onArac, firmaGoster = false, className }: {
  araclar: AracSatiri[]
  onArac: (s: AracSatiri) => void
  firmaGoster?: boolean
  className?: string
}) {
  const sirali = [...araclar].sort(
    (a, b) => Number(b.acik) - Number(a.acik) || (b.gelis?.getTime() ?? 0) - (a.gelis?.getTime() ?? 0),
  )
  return (
    <ul className={cn('divide-y', className)}>
      {sirali.map((s) => (
        <li
          key={s.id}
          onClick={() => onArac(s)}
          className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 hover:bg-muted/60"
        >
          <button type="button" className="min-w-36 flex-1 cursor-pointer rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="block text-sm">{[s.arac.marka, s.arac.model].filter(Boolean).join(' ') || 'Araç bilgisi yok'}</span>
            <span className="block text-xs text-muted-foreground">
              {[firmaGoster && s.arac.firma, `Geliş ${tarihGoster(s.arac.tarih) || '—'}`].filter(Boolean).join(' · ')}
            </span>
          </button>
          <SasiNo sasi={s.arac.sasi} />
          <DurumRozeti satir={s} />
        </li>
      ))}
    </ul>
  )
}
