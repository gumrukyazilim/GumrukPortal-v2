import { useMemo, useState } from 'react'
import { CalendarOff, CircleCheck, Files, Scale } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, paraYaz, sayiOku, tarihGoster, tarihOku, tarihYaz } from '@/lib/bicim'
import { kiymetAramaMetni, kiymetKosulu, kiymetSatirlari, type KiymetFiltre, type KiymetSatiri } from '@/lib/kiymet'
import { kiymetSuresiMetni } from '@/lib/renk'
import { firmaListesi, TUM_FIRMALAR, type ListeSecimi } from '@/lib/sabitler'
import type { Arac, KiymetKaydi } from '@/lib/tipler'
import { Bolum, Satir } from './detay'
import { FirmaSecimi } from './firma-secimi'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { OzetKartlari } from './ozet-kartlari'
import { DurumRozeti, Rozet } from './rozet'
import { SasiNo } from './sasi-no'
import { SayfaBasligi } from './sayfa-basligi'

const aracAdi = (k: KiymetKaydi) => [k.marka, k.model].filter(Boolean).join(' ')

const tarihSutunu = (id: string, baslik: string, al: (d: Arac) => unknown): Sutun<KiymetSatiri> => ({
  id,
  baslik,
  deger: (s) => (s.arac ? tarihOku(al(s.arac.arac))?.getTime() : undefined),
  hucre: (s) => s.arac && <span className="tabular-nums">{tarihGoster(al(s.arac.arac)) || <Yok />}</span>,
})
const Yok = () => <span className="text-muted-foreground">—</span>

const SUTUNLAR: Sutun<KiymetSatiri>[] = [
  {
    id: 'firma',
    baslik: 'Firma / Araç',
    deger: (s) => `${s.arac?.arac.firma ?? ''} ${aracAdi(s.kayit)}`,
    hucre: (s) => (
      <div className="max-w-52 min-w-44 whitespace-normal">
        <div className="font-medium">{s.arac?.arac.firma || (s.arac ? '—' : 'Araç kaydı bulunamadı')}</div>
        <div className="text-xs text-muted-foreground">
          {aracAdi(s.kayit) || 'Araç bilgisi yok'}{s.kayit.yil ? ` · ${s.kayit.yil}` : ''}
        </div>
        {s.mukerrer && <Rozet ton="sari" className="mt-1.5" title="Aynı şasi bu listede birden çok kez kayıtlı">Mükerrer kayıt</Rozet>}
      </div>
    ),
  },
  { id: 'sasi', baslik: 'Şasi No', deger: (s) => s.kayit.sasi || undefined, hucre: (s) => <SasiNo sasi={s.kayit.sasi} /> },
  tarihSutunu('verilis', 'Veriliş', (d) => d.kiymVv),
  tarihSutunu('donus', 'Dönüş', (d) => d.kiymGt),
  {
    id: 'sure',
    baslik: 'Kıymette Geçen',
    deger: (s) => s.arac?.kiymetSuresi?.gun,
    hucre: ({ arac }) => {
      const k = arac?.kiymetSuresi
      return k && <Rozet ton={k.gun < 0 ? 'kirmizi' : k.dondu ? 'notr' : 'mor'}>{kiymetSuresiMetni(k)}</Rozet>
    },
  },
  {
    id: 'yazi',
    baslik: 'Yazı No 1 / 2',
    deger: (s) => s.arac?.arac.kiymetYaziNo1 || s.arac?.arac.kiymetYaziNo2 || undefined,
    hucre: ({ arac }) => {
      const { kiymetYaziNo1: bir, kiymetYaziNo2: iki } = arac?.arac ?? {}
      return (bir || iki) && (
        <div className="max-w-32 min-w-24 text-xs break-all whitespace-normal tabular-nums">
          <div>{bir || <Yok />}</div>
          {iki && <div className="text-muted-foreground">{iki}</div>}
        </div>
      )
    },
  },
  tarihSutunu('tekit', 'Tekit', (d) => d.tekitTarih),
  {
    id: 'cevap',
    baslik: 'Gelen Cevap',
    deger: (s) => s.arac?.arac.kiymetGelenCevap || undefined,
    hucre: (s) => s.arac?.arac.kiymetGelenCevap && <span className="block max-w-32 min-w-24 text-xs break-all whitespace-normal tabular-nums">{s.arac.arac.kiymetGelenCevap}</span>,
  },
  {
    id: 'kiymet',
    baslik: 'Kıymet',
    deger: (s) => (s.tutar ? (sayiOku(s.tutar) ?? undefined) : undefined),
    hucre: (s) => (s.tutar || s.yazi) && (
      <div className="flex flex-col items-start gap-1">
        {s.tutar && <span className="tabular-nums">{s.tutar}</span>}
        {s.yazi && <Rozet ton="turuncu">{s.yazi}</Rozet>}
      </div>
    ),
  },
  {
    id: 'durum',
    baslik: 'Araç Durumu',
    deger: (s) => (s.arac ? (!s.arac.acik ? 2 : s.arac.kiymette ? 1 : 0) : undefined),
    hucre: (s) => s.arac && <DurumRozeti satir={s.arac} />,
  },
]

interface Props {
  kayitlar: KiymetKaydi[]
  araclar: AracSatiri[]
  bugun: Date
  secim: ListeSecimi<KiymetFiltre>
  onSecim: (s: ListeSecimi<KiymetFiltre>) => void
  onArac: (s: AracSatiri) => void
}

export function KiymetListesi({ kayitlar, araclar, bugun, secim, onSecim, onArac }: Props) {
  // Araç kaydı bulunamayan satır için sade ayrıntı; diğerlerinde araç kartı açılır.
  const [detay, setDetay] = useState<KiymetKaydi | null>(null)
  const [detayAcik, setDetayAcik] = useState(false)

  const tumu = useMemo(() => kiymetSatirlari(kayitlar, araclar), [kayitlar, araclar])
  const firmalar = useMemo(() => firmaListesi(tumu.map((s) => s.arac?.arac.firma)), [tumu])
  const firmaninki = useMemo(
    () => (secim.firma === TUM_FIRMALAR ? tumu : tumu.filter((s) => s.arac?.arac.firma === secim.firma)),
    [tumu, secim.firma],
  )
  const satirlar = useMemo(
    () => firmaninki.filter(kiymetKosulu(secim.filtre)).filter((s) => !secim.arama || eslesir(kiymetAramaMetni(s), secim.arama)),
    [firmaninki, secim.filtre, secim.arama],
  )

  const gunler = (f: KiymetFiltre) => firmaninki.filter(kiymetKosulu(f)).flatMap((s) => s.arac?.kiymetSuresi?.gun ?? [])
  const bekleyen = gunler('bekleyen')
  const donen = gunler('donen').filter((g) => g >= 0)
  const say = (f: KiymetFiltre) => firmaninki.filter(kiymetKosulu(f)).length

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Kıymet Listesi" alt={`${tarihYaz(bugun)} itibarıyla · salt okunur`}>
        <FirmaSecimi firmalar={firmalar} deger={secim.firma} onSec={(firma) => onSecim({ ...secim, firma })} />
      </SayfaBasligi>
      <OzetKartlari
        secili={secim.filtre}
        onSec={(filtre) => onSecim({ ...secim, filtre })}
        kartlar={[
          { filtre: 'tumu', baslik: 'Tüm Kayıtlar', sayi: say('tumu'), alt: 'Listedeki bütün araçlar', ikon: Files, renk: 'text-sky-700 dark:text-sky-300' },
          {
            filtre: 'bekleyen', baslik: 'Bekleyen', sayi: say('bekleyen'), ikon: Scale, renk: 'text-violet-700 dark:text-violet-300',
            alt: bekleyen.length ? `En uzun bekleyen ${Math.max(...bekleyen)} gün` : 'Bekleyen yok',
          },
          {
            filtre: 'donen', baslik: 'Dönen', sayi: say('donen'), ikon: CircleCheck, renk: 'text-emerald-700 dark:text-emerald-300',
            alt: donen.length ? `Ortalama ${Math.round(donen.reduce((a, b) => a + b, 0) / donen.length)} günde döndü` : 'Dönen yok',
          },
          {
            filtre: 'tarihsiz', baslik: 'Kıymet Tarihi Yok', sayi: say('tarihsiz'), ikon: CalendarOff, renk: 'text-muted-foreground',
            alt: 'Veriliş tarihi girilmemiş',
          },
        ]}
      />
      <ListeTablosu
        ad="Kıymet kayıtları"
        satirlar={satirlar}
        sutunlar={SUTUNLAR}
        baslangic={{ id: 'verilis', azalan: true }}
        arama={secim.arama}
        onArama={(arama) => onSecim({ ...secim, arama })}
        aramaIpucu="Şasi, firma, marka, yazı no ara"
        suzgec={`${secim.firma}|${secim.filtre}`}
        bosMetin={tumu.length ? 'Bu arama ve filtreye uyan kayıt yok.' : 'Henüz kıymet kaydı yok.'}
        onSec={(s) => {
          if (s.arac) return onArac(s.arac)
          setDetay(s.kayit)
          setDetayAcik(true)
        }}
      />
      <Sheet open={detayAcik} onOpenChange={setDetayAcik}>
        <SheetContent className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {detay && (
            <>
              <SheetHeader className="gap-1 border-b p-5 pr-12">
                <SheetTitle className="text-lg">{aracAdi(detay) || 'Araç'} {detay.yil ? `(${detay.yil})` : ''}</SheetTitle>
                <SheetDescription>Bu şasi Gelen Araçlar'da bulunamadı; yalnızca kıymet listesindeki bilgiler var.</SheetDescription>
                <SasiNo sasi={detay.sasi} className="text-sm" />
              </SheetHeader>
              <Bolum baslik="Kıymet kaydı">
                <dl>
                  <Satir ad="Renk">{detay.renk}</Satir>
                  <Satir ad="Geliş">{tarihGoster(detay.tarih)}</Satir>
                  <Satir ad="Fatura">{paraYaz(detay.fatura, '€')}</Satir>
                  <Satir ad="Kıymet">{sayiOku(detay.kiymet) === null ? detay.kiymet : paraYaz(detay.kiymet, '€')}</Satir>
                  <Satir ad="Durum">{detay.durum}</Satir>
                </dl>
              </Bolum>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
