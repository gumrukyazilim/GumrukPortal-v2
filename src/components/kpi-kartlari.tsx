import { CalendarClock, CalendarX2, CircleCheck, FileClock, Scale, TriangleAlert, Warehouse } from 'lucide-react'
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

  const bekleyen = satirlar.flatMap((s) => (s.kiymette && s.kiymetSuresi ? [s.kiymetSuresi.gun] : []))
  const daralan = say((s) => s.sureAlinmayan && typeof s.kalanGun === 'number' && s.kalanGun <= 5)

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
              {ad} gün: {say((s) => s.kademe === k && !s.ihtilafli)}
            </span>
          ))}
          {say((s) => s.ihtilafli && s.kademe >= 2) > 0 && <span>{say((s) => s.ihtilafli && s.kademe >= 2)} ihtilaflı hariç</span>}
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

  const seritler = [
    {
      filtre: 'kiymette' as const,
      baslik: 'Kıymette Bekleyen',
      ikon: Scale,
      renk: 'text-violet-700 dark:text-violet-300',
      alt: bekleyen.length ? `En uzun bekleyen ${Math.max(...bekleyen)} gün` : 'Bekleyen yok',
    },
    {
      filtre: 'sureAlinmayan' as const,
      baslik: 'Süresi Alınmayan',
      ikon: CalendarX2,
      renk: 'text-amber-700 dark:text-amber-300',
      alt: `${daralan} tanesinde 5 gün veya daha az kaldı`,
    },
    {
      filtre: 'yaklasanTescil' as const,
      baslik: 'Yaklaşan Tescil',
      ikon: CalendarClock,
      renk: 'text-orange-700 dark:text-orange-300',
      alt: '30 Nisan sınırına 60 gün veya daha az',
    },
  ]

  const dugme = (filtre: Filtre) => ({
    type: 'button' as const,
    'aria-pressed': secili === filtre,
    onClick: () => onSec(secili === filtre ? 'tumu' : filtre),
  })
  const sinif = (filtre: Filtre) =>
    cn(
      'min-w-0 cursor-pointer rounded-xl border bg-card text-left transition-colors outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring',
      secili === filtre && 'border-primary ring-1 ring-primary hover:border-primary',
    )

  return (
    <section aria-label="Özet" className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kartlar.map(({ filtre, baslik, ikon: Ikon, renk, alt }) => (
          <button key={filtre} {...dugme(filtre)} className={cn(sinif(filtre), 'flex flex-col p-4')}>
            <span className="flex items-start justify-between gap-2 text-sm text-muted-foreground">
              {baslik}
              <Ikon className={cn('mt-0.5 size-4 shrink-0', renk)} aria-hidden="true" />
            </span>
            <span className="mt-2 block text-3xl font-semibold tracking-tight">{say(filtreKosulu(filtre))}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{alt}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {seritler.map(({ filtre, baslik, ikon: Ikon, renk, alt }) => (
          <button key={filtre} {...dugme(filtre)} className={cn(sinif(filtre), 'flex items-center gap-3 px-4 py-2.5')}>
            <Ikon className={cn('size-4 shrink-0', renk)} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm">{baslik}</span>
              <span className="block text-xs text-muted-foreground">{alt}</span>
            </span>
            <span className="text-xl font-semibold tabular-nums">{say(filtreKosulu(filtre))}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
