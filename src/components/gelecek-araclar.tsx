import { useMemo, useState } from 'react'
import { ClipboardCheck, Eye, EyeOff, FolderOpen, Landmark, Ship, Truck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { Duzenle } from '@/data/kaynak'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, guvenliLink, paraYaz, sayiOku, tarihGoster, tarihOku, tarihYaz } from '@/lib/bicim'
import {
  gelecekAramaMetni, gelecekKosulu, gelecekSatirlari, kalanMetni, type GelecekFiltre, type GelecekSatiri,
} from '@/lib/gelecek'
import type { Ton } from '@/lib/renk'
import { firmaListesi, TUM_FIRMALAR, type ListeSecimi } from '@/lib/sabitler'
import type { GelecekArac } from '@/lib/tipler'
import { Bolum, Satir } from './detay'
import { FirmaSecimi } from './firma-secimi'
import { GelecekEkle } from './gelecek-ekle'
import type { Gonderen } from '@/lib/oneriler'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { OzetKartlari } from './ozet-kartlari'
import { Rozet } from './rozet'
import { SasiNo } from './sasi-no'
import { SayfaBasligi } from './sayfa-basligi'

const DURUM_TON: Record<string, Ton> = { 'YÜKLENDI': 'mor', TIRDA: 'mavi', YOLDA: 'sari', 'GÜMRÜKTE': 'yesil' }
const DURUM_AD: Record<string, string> = { 'YÜKLENDI': 'Yüklendi', TIRDA: 'Tırda', YOLDA: 'Yolda', 'GÜMRÜKTE': 'Gümrükte' }

const aracAdi = (d: GelecekArac) => [d.marka, d.model].filter(Boolean).join(' ')
const fatura = (d: GelecekArac) => (sayiOku(d.fatura) ? paraYaz(d.fatura, '€') : '')

function Rozetler({ satir: s, className }: { satir: GelecekSatiri; className?: string }) {
  if (!s.kayit.taslak && !s.geldi) return null
  return (
    <div className={className}>
      {s.kayit.taslak && <Rozet ton="mor" title="Evrak ajanı ekledi; mevcut portalda kontrol edilip kaydedilmedi">Kontrol et</Rozet>}
      {s.geldi && <Rozet ton="notr" title="Bu şasi Gelen Araçlar listesinde de var">Gelen Araçlar'da</Rozet>}
    </div>
  )
}
const DurumRozeti = ({ durum }: { durum?: string }) =>
  durum ? <Rozet ton={DURUM_TON[durum] ?? 'notr'}>{DURUM_AD[durum] ?? durum}</Rozet> : null
const kalanTonu = (kalan: number): Ton => (kalan < 0 ? 'kirmizi' : kalan === 0 ? 'yesil' : 'sari')

const SUTUNLAR: Sutun<GelecekSatiri>[] = [
  {
    id: 'firma',
    baslik: 'Firma / Araç',
    deger: (s) => `${s.kayit.firma ?? ''} ${aracAdi(s.kayit)}`,
    hucre: (s) => (
      <div className="min-w-44">
        <div className="font-medium">{s.kayit.firma || '—'}</div>
        <div className="text-xs text-muted-foreground">
          {aracAdi(s.kayit) || 'Araç bilgisi yok'}{s.kayit.yil ? ` · ${s.kayit.yil}` : ''}
        </div>
        <Rozetler satir={s} className="mt-1.5 flex flex-wrap gap-1" />
      </div>
    ),
  },
  { id: 'sasi', baslik: 'Şasi No', deger: (s) => s.kayit.sasi || undefined, hucre: (s) => <SasiNo sasi={s.kayit.sasi} /> },
  { id: 'durum', baslik: 'Durum', deger: (s) => s.kayit.durum || undefined, hucre: (s) => <DurumRozeti durum={s.kayit.durum} /> },
  {
    id: 'tahmini',
    baslik: 'Tahmini Geliş',
    deger: (s) => tarihOku(s.kayit.tahminiGelis)?.getTime(),
    hucre: (s) => s.kayit.tahminiGelis && (
      <div className="flex flex-col items-start gap-1">
        <span className="tabular-nums">{tarihGoster(s.kayit.tahminiGelis)}</span>
        {/* Gelmiş araçta gecikme sayacı yanıltır. */}
        {s.kalan !== null && !s.geldi && <Rozet ton={kalanTonu(s.kalan)}>{kalanMetni(s.kalan)}</Rozet>}
      </div>
    ),
  },
  { id: 'ulke', baslik: 'Çıkış Ülkesi', deger: (s) => s.kayit.cikisUlke || undefined, hucre: (s) => s.kayit.cikisUlke },
  {
    id: 'fatura', baslik: 'Fatura', deger: (s) => sayiOku(s.kayit.fatura) || undefined,
    hucre: (s) => <span className="tabular-nums">{fatura(s.kayit) || '—'}</span>,
  },
  {
    id: 'eklenme', baslik: 'Eklenme', deger: (s) => tarihOku(s.kayit.eklenmeTarihi)?.getTime(),
    hucre: (s) => <span className="tabular-nums">{tarihGoster(s.kayit.eklenmeTarihi) || '—'}</span>,
  },
  {
    id: 'not', baslik: 'Not',
    hucre: (s) => s.kayit.not && <span className="block max-w-56 truncate text-xs text-muted-foreground" title={s.kayit.not}>{s.kayit.not}</span>,
  },
  {
    id: 'evrak',
    baslik: 'Evrak',
    hucre: ({ kayit: d }) => {
      const link = guvenliLink(d.evrakLink)
      return link && (
        <Button asChild variant="ghost" size="icon-sm">
          <a
            href={link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
            aria-label={`${d.sasi ?? 'Araç'} evrak klasörünü aç`} title="Evrak klasörünü aç"
          >
            <FolderOpen />
          </a>
        </Button>
      )
    },
  },
]

/** Ayrıntıda kendi yeri olan alanlar; bunların dışında kalan her dolu alan "Diğer bilgiler"de gösterilir. */
const BILINEN = new Set([
  'firma', 'marka', 'model', 'yil', 'renk', 'sasi', 'fatura', 'cikisUlke', 'tahminiGelis', 'gonderici', 'gondericiEori', 'gtip',
  'ihracatEsyaKodu', 'durum', 'not', 'eklenmeTarihi', 'kaynak', 'taslak', 'evrakLink', 'tseSablon', 'v2Id',
])
/** "tse-motorGucu" → "Motor gucu" */
const alanAdi = (k: string) => {
  const s = k.replace(/^tse-/, '').replace(/([a-zğüşöçı0-9])([A-ZĞÜŞÖÇİ])/g, '$1 $2').replace(/[-_]/g, ' ').toLocaleLowerCase('tr')
  return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1)
}
const duzAlanlar = (o: Record<string, unknown>) =>
  Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined && typeof v !== 'object')

function Deger({ v }: { v: unknown }) {
  const link = guvenliLink(v)
  if (link) return <a href={link} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">Aç</a>
  return <>{v === true ? 'Evet' : v === false ? 'Hayır' : String(v)}</>
}

function Detay({ satir: s }: { satir: GelecekSatiri }) {
  const d = s.kayit
  const link = guvenliLink(d.evrakLink)
  const diger = duzAlanlar(d).filter(([k]) => !BILINEN.has(k))
  const sablon = d.tseSablon && typeof d.tseSablon === 'object' ? duzAlanlar(d.tseSablon) : []
  return (
    <>
      <SheetHeader className="gap-1 border-b p-5 pr-12">
        <SheetTitle className="text-lg">{aracAdi(d) || 'Araç'} {d.yil ? `(${d.yil})` : ''}</SheetTitle>
        <SheetDescription>{d.firma || 'Firma yok'}</SheetDescription>
        <SasiNo key={s.id} sasi={d.sasi} className="text-sm" />
        <div className="mt-2 flex flex-wrap gap-2">
          <DurumRozeti durum={d.durum} />
          <Rozetler satir={s} className="contents" />
        </div>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto" key={s.id}>
        <Bolum baslik="Not">
          <p className={d.not ? 'break-words whitespace-pre-wrap' : 'text-muted-foreground'}>{d.not || 'Not eklenmemiş.'}</p>
        </Bolum>
        <Bolum baslik="Sevkiyat">
          <dl>
            <Satir ad="Tahmini geliş">{tarihGoster(d.tahminiGelis)}</Satir>
            {s.kalan !== null && !s.geldi && <Satir ad="Kalan"><Rozet ton={kalanTonu(s.kalan)}>{kalanMetni(s.kalan)}</Rozet></Satir>}
            <Satir ad="Çıkış ülkesi">{d.cikisUlke}</Satir>
            <Satir ad="Gönderici">{d.gonderici}</Satir>
            <Satir ad="Gönderici EORI">{d.gondericiEori}</Satir>
          </dl>
        </Bolum>
        <Bolum baslik="Araç ve eşya">
          <dl>
            <Satir ad="Renk">{d.renk}</Satir>
            <Satir ad="Fatura">{fatura(d)}</Satir>
            <Satir ad="GTİP">{d.gtip}</Satir>
            <Satir ad="İhracat eşya kodu">{d.ihracatEsyaKodu}</Satir>
          </dl>
        </Bolum>
        <Bolum baslik="Kayıt">
          <dl>
            <Satir ad="Eklenme tarihi">{tarihGoster(d.eklenmeTarihi)}</Satir>
            <Satir ad="Kaynak">{d.kaynak}</Satir>
            {diger.map(([k, v]) => <Satir key={k} ad={alanAdi(k)}><Deger v={v} /></Satir>)}
          </dl>
          <Button asChild={!!link} disabled={!link} className="mt-3 w-full">
            {link ? (
              <a href={link} target="_blank" rel="noopener noreferrer"><FolderOpen /> Evrak klasörünü aç</a>
            ) : (
              <><FolderOpen /> Evrak klasörü bağlı değil</>
            )}
          </Button>
        </Bolum>
        {sablon.length > 0 && (
          <Bolum baslik="CoC'den okunan TSE bilgileri">
            <details>
              <summary className="cursor-pointer text-sm">{sablon.length} alanı göster</summary>
              <dl className="mt-2">
                {sablon.map(([k, v]) => <Satir key={k} ad={alanAdi(k)}><Deger v={v} /></Satir>)}
              </dl>
            </details>
          </Bolum>
        )}
      </div>
    </>
  )
}

interface Props {
  kayitlar: GelecekArac[]
  silinen: Record<string, unknown>
  araclar: AracSatiri[]
  bugun: Date
  secim: ListeSecimi<GelecekFiltre>
  onSecim: (s: ListeSecimi<GelecekFiltre>) => void
  /** Yalnız yöneticide dolu; yoksa ekran salt okunurdur. */
  duzenle: Duzenle | null
  kayitliFirmalar: string[]
  ekGonderici: Gonderen[]
}

export function GelecekAraclar({ kayitlar, silinen, araclar, bugun, secim, onSecim, duzenle, kayitliFirmalar, ekGonderici }: Props) {
  const oneriKayitlari = useMemo(
    () => [...kayitlar, ...araclar.map((s) => ({ firma: s.arac.firma, marka: s.arac.marka, gonderici: s.arac.gonderici }))],
    [kayitlar, araclar],
  )
  const [eklenen, setEklenen] = useState('')
  const [gelenler, setGelenler] = useState(false)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [acik, setAcik] = useState(false)

  const tumu = useMemo(() => gelecekSatirlari(kayitlar, silinen, araclar, bugun), [kayitlar, silinen, araclar, bugun])
  const gelenSayisi = tumu.filter((s) => s.geldi).length
  const gorunur = useMemo(() => tumu.filter((s) => gelenler || !s.geldi), [tumu, gelenler])
  const firmalar = useMemo(() => firmaListesi(gorunur.map((s) => s.kayit.firma)), [gorunur])
  const firmaninki = useMemo(
    () => (secim.firma === TUM_FIRMALAR ? gorunur : gorunur.filter((s) => s.kayit.firma === secim.firma)),
    [gorunur, secim.firma],
  )
  const satirlar = useMemo(
    () => firmaninki.filter(gelecekKosulu(secim.filtre)).filter((s) => !secim.arama || eslesir(gelecekAramaMetni(s), secim.arama)),
    [firmaninki, secim.filtre, secim.arama],
  )
  const say = (f: GelecekFiltre) => firmaninki.filter(gelecekKosulu(f)).length
  const geciken = firmaninki.filter((s) => !s.geldi && s.kalan !== null && s.kalan < 0).length
  const secili = tumu.find((s) => s.id === seciliId)

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Gelecek Araçlar" alt={`${tarihYaz(bugun)} itibarıyla${duzenle ? '' : ' · salt okunur'}`}>
        <div className="flex flex-wrap items-center gap-2">
        {duzenle && (
          <GelecekEkle
            firmalar={kayitliFirmalar} kayitlar={oneriKayitlari} ekGonderici={ekGonderici} bugun={bugun} duzenle={duzenle}
            onEklendi={(ad) => {
              // Yeni kayıt açık filtrenin dışında kalmasın.
              onSecim({ firma: TUM_FIRMALAR, filtre: 'tumu', arama: '' })
              setEklenen(ad)
            }}
          />
        )}
        <FirmaSecimi firmalar={firmalar} deger={secim.firma} onSec={(firma) => onSecim({ ...secim, firma })} />
        </div>
      </SayfaBasligi>
      {eklenen && <p role="status" className="text-sm">{eklenen} eklendi. Geri almak için Değişiklik Günlüğü'nü kullanın.</p>}
      <OzetKartlari
        secili={secim.filtre}
        onSec={(filtre) => onSecim({ ...secim, filtre })}
        kartlar={[
          {
            filtre: 'tumu', baslik: 'Beklenen Araç', sayi: say('tumu'), ikon: Ship, renk: 'text-sky-700 dark:text-sky-300',
            alt: geciken ? `${geciken} tanesinin tahmini tarihi geçti` : 'Geciken yok',
          },
          { filtre: 'YOLDA', baslik: 'Yolda', sayi: say('YOLDA'), alt: 'Henüz gümrüğe varmadı', ikon: Truck, renk: 'text-amber-700 dark:text-amber-300' },
          { filtre: 'GÜMRÜKTE', baslik: 'Gümrükte', sayi: say('GÜMRÜKTE'), alt: 'Gelen Araçlar\'a aktarılmayı bekliyor', ikon: Landmark, renk: 'text-emerald-700 dark:text-emerald-300' },
          { filtre: 'kontrol', baslik: 'Kontrol Edilecek', sayi: say('kontrol'), alt: 'Evrak ajanının eklediği taslaklar', ikon: ClipboardCheck, renk: 'text-violet-700 dark:text-violet-300' },
        ]}
      />
      <ListeTablosu
        ad="Gelecek araç kayıtları"
        satirlar={satirlar}
        sutunlar={SUTUNLAR}
        baslangic={{ id: 'tahmini', azalan: false }}
        arama={secim.arama}
        onArama={(arama) => onSecim({ ...secim, arama })}
        aramaIpucu="Şasi, firma, marka, gönderici, not ara"
        suzgec={`${secim.firma}|${secim.filtre}|${gelenler}`}
        bosMetin={
          gorunur.length ? 'Bu arama ve filtreye uyan kayıt yok.'
            : gelenSayisi ? `Beklenen araç yok. Listedeki ${gelenSayisi} kaydın hepsi Gelen Araçlar'a girmiş.`
              : 'Henüz gelecek araç kaydı yok.'
        }
        araclar={gelenSayisi > 0 && (
          <Button
            variant={gelenler ? 'default' : 'outline'}
            aria-pressed={gelenler}
            title="Şasisi Gelen Araçlar'da da olan kayıtlar"
            onClick={() => {
              // Gizlenen kayıtların firması seçiliyse liste nedensiz boş kalmasın.
              if (secim.firma !== TUM_FIRMALAR) onSecim({ ...secim, firma: TUM_FIRMALAR })
              setGelenler(!gelenler)
            }}
          >
            {gelenler ? <EyeOff /> : <Eye />} {gelenler ? 'Gelenleri gizle' : 'Gelenleri göster'}
            <span className="tabular-nums opacity-75">{gelenSayisi}</span>
          </Button>
        )}
        onSec={(s) => {
          setSeciliId(s.id)
          setAcik(true)
        }}
      />
      <Sheet open={acik && !!secili} onOpenChange={setAcik}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {secili && <Detay satir={secili} />}
        </SheetContent>
      </Sheet>
    </div>
  )
}
