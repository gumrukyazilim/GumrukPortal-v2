import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { TSE_ETIKET, type AracSatiri, type TseDurum } from '@/lib/arac'
import { KADEME_ARALIK, type Kademe } from '@/lib/ardiye'
import { grupla, paraYaz, tarihYaz } from '@/lib/bicim'
import { KADEME_DOLGU } from '@/lib/renk'
import { firmaListesi, TUM_FIRMALAR } from '@/lib/sabitler'
import { cn } from '@/lib/utils'
import { FirmaSecimi } from './firma-secimi'
import { SayfaBasligi } from './sayfa-basligi'

const AylikGrafik = lazy(() => import('./aylik-grafik'))
const EN_COK = 8

interface Cubuk {
  ad: string
  adet: number
  ek?: string
  dolgu?: string
  onSec?: () => void
}

/** Adları ve sayıları yazıyla veren yatay çubuklar. Uzunluk en büyük değere, yüzde toplama göredir. */
function Dagilim({ cubuklar }: { cubuklar: Cubuk[] }) {
  const toplam = cubuklar.reduce((a, c) => a + c.adet, 0)
  const enBuyuk = Math.max(1, ...cubuklar.map((c) => c.adet))
  if (!toplam) return <p className="py-8 text-center text-sm text-muted-foreground">Gösterilecek araç yok.</p>
  return (
    <ul className="grid gap-3">
      {cubuklar.map(({ ad, adet, ek, dolgu = 'bg-(--chart-1)', onSec }) => (
        <li key={ad}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            {onSec ? (
              <button
                type="button" onClick={onSec} title="Bu firmaya göre süz"
                className="min-w-0 cursor-pointer truncate rounded text-left underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {ad}
              </button>
            ) : <span className="min-w-0 truncate">{ad}</span>}
            <span className="shrink-0 tabular-nums">
              <span className="font-medium">{adet}</span>
              <span className="text-xs text-muted-foreground"> · %{Math.round((adet / toplam) * 100)}{ek && ` · ${ek}`}</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-muted" aria-hidden="true">
            {adet > 0 && <div className={cn('h-full min-w-1 rounded-full', dolgu)} style={{ width: `${(adet / enBuyuk) * 100}%` }} />}
          </div>
        </li>
      ))}
    </ul>
  )
}

function Kart({ baslik, alt, className, children }: { baslik: string; alt: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-xl border bg-card p-4', className)}>
      <h2 className="text-sm font-medium">{baslik}</h2>
      <p className="mb-4 text-xs text-muted-foreground">{alt}</p>
      {children}
    </section>
  )
}

export function Analiz({ araclar, bugun, tarifeYedek }: { araclar: AracSatiri[]; bugun: Date; tarifeYedek: boolean }) {
  const [firma, setFirma] = useState(TUM_FIRMALAR)
  const firmalar = useMemo(() => firmaListesi(araclar.map((s) => s.arac.firma)), [araclar])
  const liste = useMemo(() => (firma === TUM_FIRMALAR ? araclar : araclar.filter((s) => s.arac.firma === firma)), [araclar, firma])
  const aciklar = liste.filter((s) => s.acik)
  const say = (l: AracSatiri[], f: (s: AracSatiri) => boolean) => l.filter(f).length

  const yil = bugun.getFullYear()
  const ay = bugun.getMonth()
  const gelen = (bas: Date, son: Date) => say(liste, (s) => !!s.gelis && s.gelis >= bas && s.gelis <= son)
  const oncekiAy = new Date(yil, ay - 1, 1).toLocaleDateString('tr-TR', { month: 'long' })

  const firmaCubuklari = useMemo<Cubuk[]>(() => {
    const gruplar = [...grupla(liste, (s) => s.arac.firma || 'Firma yok')]
      .map(([ad, l]) => ({ ad, adet: l.length, acik: l.filter((s) => s.acik).length }))
      .sort((a, b) => b.adet - a.adet || a.ad.localeCompare(b.ad, 'tr'))
    const kalan = gruplar.slice(EN_COK)
    const ek = (acik: number) => (acik ? `${acik} açık` : undefined)
    return [
      ...gruplar.slice(0, EN_COK).map(({ ad, adet, acik }) => ({ ad, adet, ek: ek(acik), onSec: () => setFirma(ad) })),
      ...(kalan.length ? [{
        ad: `Diğer ${kalan.length} firma`, adet: kalan.reduce((a, g) => a + g.adet, 0),
        ek: ek(kalan.reduce((a, g) => a + g.acik, 0)), dolgu: 'bg-muted-foreground/50',
      }] : []),
    ]
  }, [liste])

  const kartlar = [
    { ad: 'Bu Ay Gelen', deger: gelen(new Date(yil, ay, 1), bugun), alt: `${oncekiAy} ayında ${gelen(new Date(yil, ay - 1, 1), new Date(yil, ay, 0))}` },
    { ad: 'Bu Yıl Gelen', deger: gelen(new Date(yil, 0, 1), bugun), alt: `Geçen yıl aynı güne kadar ${gelen(new Date(yil - 1, 0, 1), new Date(yil - 1, ay, bugun.getDate()))}` },
    { ad: 'Açık Araç', deger: aciklar.length, alt: `Toplam ${liste.length} araç içinde` },
    {
      ad: 'Bugünkü Ardiye', deger: paraYaz(aciklar.reduce((a, s) => a + (s.ardiye ?? 0), 0), '₺'),
      alt: tarifeYedek ? 'Açık araçlar · yedek tarifeyle' : 'Açık araçların toplamı',
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Analiz" alt={`${tarihYaz(bugun)} itibarıyla · salt okunur`}>
        <FirmaSecimi firmalar={firmalar} deger={firma} onSec={setFirma} />
      </SayfaBasligi>
      <section aria-label="Özet" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kartlar.map(({ ad, deger, alt }) => (
          <div key={ad} className="min-w-0 rounded-xl border bg-card p-4">
            <div className="text-sm text-muted-foreground">{ad}</div>
            <div className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{deger}</div>
            <div className="mt-1 text-xs text-muted-foreground">{alt}</div>
          </div>
        ))}
      </section>
      <Kart baslik="Aylık gelen araç" alt={`Son 12 ay · ${firma === TUM_FIRMALAR ? 'tüm firmalar' : firma}`}>
        <Suspense fallback={<div className="h-56" />}><AylikGrafik satirlar={liste} bugun={bugun} /></Suspense>
      </Kart>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Kart baslik="Firmalara göre araç" alt="Bugüne kadar gelen bütün araçlar" className="lg:row-span-3">
          <Dagilim cubuklar={firmaCubuklari} />
        </Kart>
        <Kart baslik="Araç durumu" alt="Bütün araçlar">
          <Dagilim cubuklar={[
            { ad: 'Antrepoda', adet: say(liste, (s) => s.acik && !s.kiymette), dolgu: 'bg-sky-500' },
            { ad: 'Kıymette', adet: say(liste, (s) => s.kiymette), dolgu: 'bg-violet-500' },
            { ad: 'Tamamlandı', adet: say(liste, (s) => !s.acik), dolgu: 'bg-muted-foreground/50' },
          ]} />
        </Kart>
        <Kart baslik="TSE durumu" alt="Yalnızca açık araçlar">
          <Dagilim cubuklar={([[0, 'bg-muted-foreground/50'], [1, 'bg-sky-500'], [2, 'bg-emerald-500']] as [TseDurum, string][])
            .map(([d, dolgu]) => ({ ad: TSE_ETIKET[d], adet: say(aciklar, (s) => s.tse === d), dolgu }))} />
        </Kart>
        <Kart baslik="Ardiye kademesi" alt="Yalnızca açık araçlar, antrepoda geçen güne göre">
          <Dagilim cubuklar={[
            ...([1, 2, 3, 4] as Kademe[]).map((k) => ({ ad: KADEME_ARALIK[k], adet: say(aciklar, (s) => s.kademe === k), dolgu: KADEME_DOLGU[k] })),
            ...(say(aciklar, (s) => s.kademe === 0) ? [{ ad: 'Geliş tarihi yok', adet: say(aciklar, (s) => s.kademe === 0), dolgu: KADEME_DOLGU[0] }] : []),
          ]} />
        </Kart>
      </div>
    </div>
  )
}
