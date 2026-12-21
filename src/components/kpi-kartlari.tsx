import { CircleCheck, FileClock, TriangleAlert, Warehouse } from 'lucide-react'
import { filtreKosulu, type AracSatiri, type Filtre } from '@/lib/arac'
import { KADEME_DOLGU } from '@/lib/renk'
import { cn } from '@/lib/utils'

interface Props {
  satirlar: AracSatiri[]
  secili: Filtre
  onSec: (f: Filtre) => void
}

export function KpiKartlari({ satirlar, secili, onSec }: Props) {
  const say = (f: (s: AracSatiri) => boolean) => satirlar.filter(f).length

  const kartlar = [
    {
      filtre: 'acik' as const,
      baslik: 'Antrepodaki Araç',
      ikon: Warehouse,
      renk: 'text-sky-700 dark:text-sky-300',
      alt: `${say((s) => s.kiymette)} tanesi kıymette bekliyor`,
    },
    {
      filtre: 'tse' as const,
      baslik: 'TSE Bekleyen',
      ikon: FileClock,
      renk: 'text-violet-700 dark:text-violet-300',
      alt: `${say((s) => s.acik && s.tse === 0)} başlamadı · ${say((s) => s.acik && s.tse === 1)} başvuruda`,
    },
    {
      filtre: 'kritik' as const,
      baslik: 'Kritik Ardiye (20+ gün)',
      ikon: TriangleAlert,
      renk: 'text-red-700 dark:text-red-300',
      alt: (
        <span className="flex flex-wrap gap-x-3">
          {([[2, '21–50'], [3, '51–80'], [4, '81+']] as const).map(([k, ad]) => (
            <span key={k} className="flex items-center gap-1">
              <span className={cn('size-1.5 rounded-full', KADEME_DOLGU[k])} aria-hidden="true" />
              {ad} gün: {say((s) => s.kademe === k)}
            </span>
          ))}
        </span>
      ),
    },
    {
      filtre: 'kapali' as const,
      baslik: 'Tamamlanan',
      ikon: CircleCheck,
      renk: 'text-emerald-700 dark:text-emerald-300',
      alt: `Toplam ${satirlar.length} araç içinde`,
    },
  ]

  return (
    <section aria-label="Özet" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {kartlar.map(({ filtre, baslik, ikon: Ikon, renk, alt }) => {
        const aktif = secili === filtre
        return (
          <button
            key={filtre}
            type="button"
            aria-pressed={aktif}
            onClick={() => onSec(aktif ? 'tumu' : filtre)}
            className={cn(
              'cursor-pointer rounded-xl border bg-card p-4 text-left transition-colors outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring',
              aktif && 'border-primary ring-1 ring-primary hover:border-primary',
            )}
          >
            <span className="flex items-center justify-between text-sm text-muted-foreground">
              {baslik}
              <Ikon className={cn('size-4', renk)} aria-hidden="true" />
            </span>
            <span className="mt-2 block text-3xl font-semibold tracking-tight">{say(filtreKosulu(filtre))}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{alt}</span>
          </button>
        )
      })}
    </section>
  )
}
