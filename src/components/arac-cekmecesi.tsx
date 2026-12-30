import { Check, ExternalLink, FolderOpen, MessageCircle, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { KADEME_ARALIK, sicramayaKalan, type Tarifeler } from '@/lib/ardiye'
import { evrakDurumlari, transferleriBul, type AracSatiri } from '@/lib/arac'
import { guvenliLink, kiymetGoster, paraYaz, sasiTemizle, sayiOku, tarihGoster } from '@/lib/bicim'
import { durumMesaji, whatsappAdresi } from '@/lib/durum-mesaji'
import { evrakListesi } from '@/lib/evrak-dosyalari'
import { girisGumrugu, menseUlke, yakitTipi } from '@/lib/kunye'
import { KADEME_TON, kalanGunMetni, kalanGunTonu, kiymetSuresiMetni } from '@/lib/renk'
import type { Arac, Transfer } from '@/lib/tipler'
import type { Duzenle } from '@/data/kaynak'
import { sasiAnahtari, type DegisiklikKaydi } from '@/lib/duzenle'
import { mukerrerIzleri, sasiSayisi, type Hazirlik } from '@/lib/tse-hazirlik'
import { ArdiyeOzeti } from './ardiye-ozeti'
import { BeyannameKarti } from './beyanname-karti'
import { DilekceSekmesi } from './dilekce-sekmesi'
import { DuzenleSekmesi } from './duzenle-sekmesi'
import { Bolum, Satir } from './detay'
import { EvrakDuzeni } from './evrak-duzeni'
import { EvrakGalerisi } from './evrak-galerisi'
import { KopyalaDugmesi } from './kopyala-dugmesi'
import { PortalBaglantisi } from './portal-baglantisi'
import { DurumRozeti, KademeCubugu, Rozet, TseRozeti } from './rozet'
import { SasiNo } from './sasi-no'
import { TseHazirlikBolumu } from './tse-hazirlik-bolumu'

/** "No / tarih" çiftini tek satırda gösterir; ikisi de boşsa '' döner. */
const noTarih = (no: unknown, tarih?: unknown) =>
  [String(no ?? '').trim(), tarihGoster(tarih)].filter(Boolean).join(' / ')

function netAgirlik(d: Arac): string {
  const ham = [d.net, d.netAgirlik, d.tseSablon?.['tse-netAgirlik']].find((v) => String(v ?? '').trim())
  const n = sayiOku(ham)
  return n ? `${n.toLocaleString('tr-TR')} kg` : ''
}

/** Portalın eskiden kendiliğinden yazdığı 1.850 € navlun gerçek tutar sayılmaz. */
function navlunTutari(d: Arac): string {
  const n = sayiOku(d.navlunTutar)
  const sigorta = sayiOku(d.sigortaTutar)
  if (!n || (n === 1850 && !d.navlunFaturaNo && (!sigorta || sigorta === 50))) return ''
  return paraYaz(n, '€', true)
}

const transferTutari = (t: Transfer) => {
  const n = sayiOku(t.tutar)
  if (n === null) return 'Tutar yok'
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${t.doviz || 'EUR'}`
}

const VERGILER = [
  ['gvm', 'Gümrük vergisi matrahı'],
  ['gv', 'Gümrük vergisi'],
  ['emy', 'Ek mali yükümlülük'],
  ['trt', 'TRT bandrol'],
  ['kdvm', 'KDV matrahı'],
  ['kdvTutari', 'KDV'],
] as const

const BELGELER = [
  ['tseEgzozPdfUrl', 'Egzoz belgesi'],
  ['tseRaporPdfUrl', 'TSE raporu'],
  ['ulmPdfUrl', 'ULM raporu'],
  ['cocUrl', 'CoC'],
  ['cocTrUrl', 'CoC (Türkçe)'],
] as const

interface SekmeProps {
  satir: AracSatiri
  tarifeler: Tarifeler
  tarifeYedek: boolean
  bugun: Date
  vergiNo: string
  /** Yalnızca yöneticide dolu. */
  duzenle: Duzenle | null
}

function GenelSekmesi({ satir, tarifeler, tarifeYedek, bugun, vergiNo }: SekmeProps) {
  const d = satir.arac
  const sicrama = satir.gecenGun === null ? null : sicramayaKalan(satir.gecenGun)
  const k = satir.kiymetSuresi
  return (
    <>
      {satir.gecenGun !== null && (
        <Bolum baslik="Ardiye">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-2xl font-semibold tracking-tight">{paraYaz(satir.ardiye, '₺')}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {satir.gecenGun}. gün
                {sicrama === null ? ' · en yüksek kademe' : ` · ücret ${sicrama} gün sonra artacak`}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Rozet ton={KADEME_TON[satir.kademe]}>{KADEME_ARALIK[satir.kademe]}</Rozet>
              <KademeCubugu kademe={satir.kademe} />
            </div>
          </div>
          {tarifeYedek && <p className="mt-2 text-xs text-muted-foreground">Koddaki 2026 yedek tarifesiyle hesaplandı.</p>}
          <ArdiyeOzeti satir={satir} tarifeler={tarifeler} tarifeYedek={tarifeYedek} bugun={bugun} vergiNo={vergiNo} />
        </Bolum>
      )}

      <Bolum baslik="Süreler">
        <dl>
          <Satir ad="Geliş">{tarihGoster(d.tarih)}</Satir>
          {satir.ilkSureSonu && <Satir ad="İlk süre sonu">{satir.ilkSureSonu}</Satir>}
          <Satir ad="Ek süre">{tarihGoster(d.ekSure)}</Satir>
          <Satir ad="Antrepo">{tarihGoster(d.antTarih)}</Satir>
          <Satir ad="Beyanname tescil">{tarihGoster(d.beynmCif)}</Satir>
          {satir.sonGun && <Satir ad="Son gün">{satir.kiymette ? satir.sonTarih : satir.sonGun}</Satir>}
          {satir.kalanGun !== null && (
            <Satir ad="Kalan">
              <Rozet ton={kalanGunTonu(satir)}>{kalanGunMetni(satir)}</Rozet>
            </Satir>
          )}
          {d.kapanisTarih && <Satir ad="Kapanış">{tarihGoster(d.kapanisTarih)}</Satir>}
        </dl>
      </Bolum>

      <Bolum baslik="Kıymet">
        <dl>
          <Satir ad="Kıymette geçen süre">
            {k && <Rozet ton={k.gun < 0 ? 'kirmizi' : k.dondu ? 'notr' : 'mor'}>{kiymetSuresiMetni(k)}</Rozet>}
          </Satir>
          <Satir ad="Kıymete veriliş">{tarihGoster(d.kiymVv)}</Satir>
          <Satir ad="Kıymetten geliş">{tarihGoster(d.kiymGt)}</Satir>
          <Satir ad="1. yazı no">{d.kiymetYaziNo1}</Satir>
          <Satir ad="2. yazı (tekit) no">{d.kiymetYaziNo2}</Satir>
          <Satir ad="Tekit tarihi">{tarihGoster(d.tekitTarih)}</Satir>
          <Satir ad="Gelen cevap no">{d.kiymetGelenCevap}</Satir>
        </dl>
      </Bolum>

      <Bolum baslik="Araç ve eşya">
        <dl>
          <Satir ad="Renk">{d.renk}</Satir>
          <Satir ad="Yakıt / tahrik">{yakitTipi(d)}</Satir>
          <Satir ad="Gönderici">{d.gonderici}</Satir>
          <Satir ad="GTİP">{d.gtip || d.tseSablon?.['tse-gtipNo']}</Satir>
          <Satir ad="Özet beyan no">{d.ozetBeyan}</Satir>
          <Satir ad="IMEI">{d.imei || d.brut}</Satir>
          <Satir ad="Net ağırlık">{netAgirlik(d)}</Satir>
          <Satir ad="Teslim şekli">{d.teslim || d.teslimSekli}</Satir>
        </dl>
      </Bolum>
    </>
  )
}

function BeyannameSekmesi({ satir }: SekmeProps) {
  const d = satir.arac
  const vergiler = VERGILER.filter(([k]) => sayiOku(d[k]) !== null)
  const toplamVar = sayiOku(d.toplamVergi) !== null
  const transferler = transferleriBul(d)
  const banka = transferler.findLast((t) => t.bankaAdi)
  // Portal gibi: transfer yokken kayda sızmış firma banka kodu araca aitmiş gibi gösterilmez.
  const bankaKodu =
    transferler.length > 0 || d.bilgeBankaKoduManuel || d.banka28Kilit
      ? d.bilgeBankaKodu || transferler.find((t) => t.bilgeBankaKodu)?.bilgeBankaKodu
      : ''
  return (
    <>
      <Bolum baslik="Beyanname">
        <dl>
          <Satir ad="Beyanname no">{d.beyanname}</Satir>
          <Satir ad="Motor no (kayıttaki)">{d.motorNo}</Satir>
          <Satir ad="Menşe">{menseUlke(d)}</Satir>
          <Satir ad="T2 / MRN no">{d.mrnNo}</Satir>
          <Satir ad="Giriş gümrüğü">{girisGumrugu(d)}</Satir>
          <Satir ad="Taşıyıcı plaka">{[d.tirPlaka || d.plaka, d.tirUlke].filter(Boolean).join(' · ')}</Satir>
          <Satir ad="Kap adedi">1 (araç başına)</Satir>
          <Satir ad="A.TR no / tarih">{noTarih(d.atrNo, d.atrTarih)}</Satir>
          <Satir ad="BTK yazı no">{d.btkYaziNo}</Satir>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">
          Beyannameye yazılacak motor no, firmanın ÖTV muafiyetine göre değişir; Beyanname Kartı'ndan alın.
        </p>
      </Bolum>

      <Bolum baslik="Fatura ve navlun">
        <dl>
          <Satir ad="Fatura">{paraYaz(d.fatura, '€')}</Satir>
          <Satir ad="Fatura no / tarih">{noTarih(d.faturaNo, d.faturaTarih || d.faturaTarihi)}</Satir>
          <Satir ad="Kıymet">{kiymetGoster(d.kiymet)}</Satir>
          <Satir ad="Navlun">{navlunTutari(d)}</Satir>
          <Satir ad="Navlun faturası">{noTarih(d.navlunFaturaNo, d.navlunFaturaTarih)}</Satir>
        </dl>
      </Bolum>

      <Bolum baslik="Banka ve transferler">
        <dl>
          <Satir ad="Banka">{d.banka28Kilit || [banka?.bankaAdi, banka?.subeAdi].filter(Boolean).join(' — ')}</Satir>
          <Satir ad="BİLGE banka kodu">{bankaKodu}</Satir>
        </dl>
        {transferler.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">Kayıtlı transfer yok.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {transferler.map((t, i) => (
              <li key={i} className="rounded-lg border px-3 py-2 tabular-nums">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{transferTutari(t)}</span>
                  <span className="text-xs text-muted-foreground">{tarihGoster(t.tarih)}</span>
                </div>
                <div className="mt-0.5 text-xs break-all text-muted-foreground">
                  {t.belgeId ? `Belge ID: ${t.belgeId}` : t.not || 'Belge ID yok'}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Bolum>

      <Bolum baslik="Vergi özeti">
        <dl>
          {vergiler.map(([k, ad]) => <Satir key={k} ad={ad}>{paraYaz(d[k], '₺', true)}</Satir>)}
          {toplamVar && (
            <div className="mt-2 border-t pt-2 font-medium">
              <Satir ad="Toplam vergi">{paraYaz(d.toplamVergi, '₺', true)}</Satir>
            </div>
          )}
        </dl>
        {vergiler.length === 0 && !toplamVar && (
          <p className="text-xs text-muted-foreground">Bu araç için kayıtlı vergi bilgisi yok.</p>
        )}
      </Bolum>
    </>
  )
}

function EvrakSekmesi({ satir, duzenle }: SekmeProps) {
  const d = satir.arac
  const evrakLink = guvenliLink(d.evrakLink)
  const { gorunen: dosyalar, kaldirilan } = evrakListesi(d)
  const belgeler = BELGELER.flatMap(([k, ad]) => {
    const link = guvenliLink(d[k])
    return link ? [{ ad, link }] : []
  })
  return (
    <>
      <Bolum baslik="TSE ve ULM">
        <dl>
          <Satir ad="TSE durumu"><TseRozeti tse={satir.tse} /></Satir>
          <Satir ad="TSE başvuru no">{d.tseBasvuruNo}</Satir>
          <Satir ad="TSE belge no">{d.tseBelgeNo}</Satir>
          <Satir ad="TSE onayı">{tarihGoster(d.tseOnayTarihi)}</Satir>
          <Satir ad="ULM rapor no / tarih">{noTarih(d.ulmRaporNo, d.ulmTarih)}</Satir>
        </dl>
      </Bolum>

      <Bolum baslik="Evraklar">
        {satir.acik && (
          <ul className="flex flex-wrap gap-1.5">
            {evrakDurumlari(d).map((e) => (
              <li key={e.tip}>
                <Rozet ton={e.tamam ? 'yesil' : 'notr'}>
                  {e.tamam ? <Check className="size-3" /> : <Minus className="size-3" />}
                  {e.ad}
                  <span className="sr-only">{e.tamam ? 'tamam' : 'eksik'}</span>
                </Rozet>
              </li>
            ))}
          </ul>
        )}
        {belgeler.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {belgeler.map((b) => (
              <li key={b.ad}>
                <Button asChild variant="outline" size="sm">
                  <a href={b.link} target="_blank" rel="noopener noreferrer">{b.ad} <ExternalLink /></a>
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button asChild={!!evrakLink} disabled={!evrakLink} className="mt-3 w-full">
          {evrakLink ? (
            <a href={evrakLink} target="_blank" rel="noopener noreferrer">
              <FolderOpen /> Evrak klasörünü aç
            </a>
          ) : (
            <>
              <FolderOpen /> Evrak klasörü bağlı değil
            </>
          )}
        </Button>
      </Bolum>

      <Bolum baslik={`Taranmış evraklar${dosyalar.length ? ` (${dosyalar.length})` : ''}`}>
        <EvrakGalerisi dosyalar={dosyalar} sasi={d.sasi} />
        {duzenle && (dosyalar.length > 0 || kaldirilan.length > 0) && (
          <EvrakDuzeni key={satir.id} sasi={String(d.sasi ?? '')} arac={d} dosyalar={dosyalar} kaldirilan={kaldirilan} duzenle={duzenle} />
        )}
      </Bolum>

      <Bolum baslik="Not">
        <p className={d.not ? 'whitespace-pre-wrap' : 'text-muted-foreground'}>{d.not || 'Not eklenmemiş.'}</p>
      </Bolum>
    </>
  )
}

/** Müşteriye giden durum mesajı: WhatsApp'ta alıcı seçilir ya da metin kopyalanır. */
function DurumPaylas({ satir }: { satir: AracSatiri }) {
  const metin = durumMesaji(satir)
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button asChild size="sm">
        <a href={whatsappAdresi(metin)} target="_blank" rel="noopener noreferrer" title="Mesaj hazır açılır; alıcıyı siz seçersiniz">
          <MessageCircle /> WhatsApp'ta Paylaş
        </a>
      </Button>
      <KopyalaDugmesi metin={metin} ad="Mesajı kopyala" />
    </div>
  )
}

/** Kartın içindeki karşılığını açar. Başvuru ve evrak üretimi mevcut portaldadır. */
function Kisayollar({ sasi, izVar, onGit }: { sasi?: string; izVar: boolean; onGit: (sekme: string, bolum?: string) => void }) {
  return (
    <div className="border-t px-5 py-3">
      {izVar && <p className="mb-2 text-xs text-red-700 dark:text-red-300">Bu araçta TSE başvuru izi var; portalda yeniden başvurmayın.</p>}
      <div className="grid grid-cols-3 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => onGit('evrak', 'tse-hazirlik')}>TSE Başvuru</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onGit('evrak', 'paket-listesi')}>4'lü Paket</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onGit('dilekce')}>Dilekçe</Button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {sasi && <KopyalaDugmesi metin={sasiTemizle(sasi)} ad="Şasiyi kopyala" />}
        <PortalBaglantisi sasi={sasi} />
      </div>
    </div>
  )
}

const SEKMELER = [
  { id: 'genel', ad: 'Genel', ek: ' / Süreler', Icerik: GenelSekmesi },
  { id: 'beyanname', ad: 'Beyanname', ek: ' / Maliyet', Icerik: BeyannameSekmesi },
  { id: 'evrak', ad: 'TSE', ek: ' / Evraklar', Icerik: EvrakSekmesi },
]

interface Props {
  satir: AracSatiri | null
  acik: boolean
  sekme: string
  onSekme: (s: string) => void
  /** WhatsApp ve portal işlemleri mevcut portalda da yalnızca yöneticiye açıktır. */
  yonetici: boolean
  /** Yalnızca yöneticide dolu. */
  duzenle: Duzenle | null
  gunluk: Record<string, DegisiklikKaydi> | null
  hazirliklar: Record<string, Hazirlik> | null
  satirlar: AracSatiri[]
  tarifeler: Tarifeler
  tarifeYedek: boolean
  bugun: Date
  vergiNo: string
  onKapat: () => void
}

export function AracCekmecesi({ satir, acik, sekme, onSekme, yonetici, duzenle, gunluk, hazirliklar, satirlar, tarifeler, tarifeYedek, bugun, vergiNo, onKapat }: Props) {
  const git = (hedef: string, bolum?: string) => {
    onSekme(hedef)
    // Sekme içeriği çizildikten sonra kaydırılır.
    if (bolum) setTimeout(() => document.getElementById(bolum)?.scrollIntoView({ block: 'start' }), 50)
  }
  const d = satir?.arac
  return (
    <Sheet open={acik} onOpenChange={(a) => !a && onKapat()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        {satir && d && (
          <Tabs value={sekme} onValueChange={onSekme} className="min-h-0 flex-1 gap-0">
            <SheetHeader className="gap-1 p-5 pr-12 pb-4">
              <SheetTitle className="text-lg">
                {[d.marka, d.model].filter(Boolean).join(' ') || 'Araç'} {d.yil ? `(${d.yil})` : ''}
              </SheetTitle>
              <SheetDescription>{d.firma || 'Firma yok'}</SheetDescription>
              <SasiNo key={`sasi-${satir.id}`} sasi={d.sasi} className="text-sm" />
              <div className="mt-2 flex flex-wrap gap-2">
                <DurumRozeti satir={satir} />
                {satir.yaklasanTescil && <Rozet ton="turuncu">Tescil sınırı yaklaşıyor</Rozet>}
              </div>
              {yonetici && <DurumPaylas key={`paylas-${satir.id}`} satir={satir} />}
              {yonetici && <div className="mt-2"><BeyannameKarti key={`kart-${satir.id}`} arac={d} vergiNo={vergiNo} /></div>}
            </SheetHeader>
            <div className="border-b px-5 pb-3">
              <TabsList className="w-full">
                {SEKMELER.map((x) => (
                  <TabsTrigger key={x.id} value={x.id}>
                    <span>{x.ad}<span className="max-sm:hidden">{x.ek}</span></span>
                  </TabsTrigger>
                ))}
                {duzenle && <TabsTrigger value="duzenle">Düzenle</TabsTrigger>}
                {duzenle && <TabsTrigger value="dilekce">Dilekçe</TabsTrigger>}
              </TabsList>
            </div>
            {SEKMELER.map(({ id, Icerik }) => (
              // Araç değişince sekme baştan kaydırılsın.
              <TabsContent key={`${satir.id}-${id}`} value={id} className="min-h-0 overflow-y-auto">
                <Icerik satir={satir} tarifeler={tarifeler} tarifeYedek={tarifeYedek} bugun={bugun} vergiNo={vergiNo} duzenle={duzenle} />
                {id === 'evrak' && duzenle && (
                  <TseHazirlikBolumu satir={satir} duzenle={duzenle} hazirlik={hazirliklar?.[sasiAnahtari(d.sasi)]}
                    ayniSasi={sasiSayisi(satirlar, d.sasi)} />
                )}
              </TabsContent>
            ))}
            {duzenle && (
              <TabsContent key={`${satir.id}-duzenle`} value="duzenle" className="min-h-0 overflow-y-auto">
                <DuzenleSekmesi satir={satir} duzenle={duzenle} gunluk={gunluk} />
              </TabsContent>
            )}
            {duzenle && (
              <TabsContent key={`${satir.id}-dilekce`} value="dilekce" className="min-h-0 overflow-y-auto">
                <DilekceSekmesi satir={satir} vergiNo={vergiNo} bugun={bugun} />
              </TabsContent>
            )}
            {duzenle && <Kisayollar sasi={d.sasi} izVar={mukerrerIzleri(d).length > 0} onGit={git} />}
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  )
}
