import { useMemo, useState } from 'react'
import { CircleAlert, HandCoins, PiggyBank, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, paraYaz, tarihGoster, tarihYaz } from '@/lib/bicim'
import {
  cariAramaMetni, cariKosulu, cariSatirlari, tutarTopla, usdIzi, type CariFiltre, type CariSatiri, type HareketSatiri, type Tutar,
} from '@/lib/cari'
import type { Ton } from '@/lib/renk'
import type { ListeSecimi } from '@/lib/sabitler'
import type { CariHareket, FirmaMeta } from '@/lib/tipler'
import { cn } from '@/lib/utils'
import type { Duzenle } from '@/data/kaynak'
import type { CariKaydi } from '@/lib/cari-yaz'
import { CariHareketEkle, CariGeriAl, KayipHareketler } from './cari-islem'
import { Satir } from './detay'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { OdemesizCikisRaporu } from './odemesiz-cikis-raporu'
import { OzetKartlari } from './ozet-kartlari'
import { Rozet } from './rozet'
import { SasiNo } from './sasi-no'
import { SayfaBasligi } from './sayfa-basligi'

const DURUM: Record<CariSatiri['durum'], [string, Ton]> = {
  borclu: ['Borçlu', 'sari'], alacakli: ['Ön ödemesi var', 'yesil'], kapali: ['Bakiye yok', 'notr'],
}
const sifir = (n: number) => Math.abs(n) < 0.005

function Para({ n, birim, className }: { n: number; birim: '€' | '₺'; className?: string }) {
  return (
    <span className={cn('whitespace-nowrap tabular-nums', sifir(n) ? 'text-muted-foreground' : n < 0 && 'text-emerald-700 dark:text-emerald-300', className)}>
      {sifir(n) ? '—' : paraYaz(n, birim, true)}
    </span>
  )
}
const ikili = ({ g, t }: Tutar) =>
  [!sifir(g) && paraYaz(g, '€', true), !sifir(t) && paraYaz(t, '₺', true)].filter(Boolean).join(' · ') || 'Yok'

const SUTUNLAR: Sutun<CariSatiri>[] = [
  { id: 'firma', baslik: 'Firma', deger: (s) => s.firma, hucre: (s) => <div className="max-w-64 min-w-44 font-medium whitespace-normal">{s.firma}</div> },
  { id: 'gumruk', baslik: 'Gümrük (€)', deger: (s) => s.g, hucre: (s) => <Para n={s.g} birim="€" className="font-medium" /> },
  { id: 'tse', baslik: 'TSE (₺)', deger: (s) => s.t, hucre: (s) => <Para n={s.t} birim="₺" className="font-medium" /> },
  { id: 'durum', baslik: 'Durum', deger: (s) => DURUM[s.durum][0], hucre: (s) => <Rozet ton={DURUM[s.durum][1]}>{DURUM[s.durum][0]}</Rozet> },
  { id: 'acik', baslik: 'Açık Kayıt', deger: (s) => s.acikSayisi, hucre: (s) => <span className="tabular-nums">{s.acikSayisi}</span> },
  {
    id: 'cikan', baslik: 'Çıkan, Ödemesiz', deger: (s) => s.cikanSayisi,
    hucre: (s) => s.cikanSayisi > 0 && <Rozet ton="kirmizi">{s.cikanSayisi} kayıt</Rozet>,
  },
  {
    id: 'son', baslik: 'Son Hareket', deger: (s) => s.sonTarih?.getTime(),
    hucre: (s) => s.sonTarih && <span className="tabular-nums">{tarihYaz(s.sonTarih)}</span>,
  },
]

function hareketRozeti({ h, g, t, acik, cikanOdemesiz }: HareketSatiri): [string, Ton] {
  if (!acik) return ['Kapandı', 'notr']
  if (h.isTahsilat) return String(h.sasi ?? '').trim() ? ['Kısmi tahsilat', 'yesil'] : ['Ön ödeme', 'yesil']
  if (cikanOdemesiz) return ['Çıkış yaptı, ödenmedi', 'kirmizi']
  return sifir(g) && sifir(t) ? ['Tutar girilmemiş', 'notr'] : ['Bekliyor', 'sari']
}

const GORUNUMLER = [
  { id: 'acik', ad: 'Açık', kosul: (x: HareketSatiri) => x.acik },
  { id: 'cikan', ad: 'Çıkan, ödemesiz', kosul: (x: HareketSatiri) => x.cikanOdemesiz },
  { id: 'tumu', ad: 'Tümü', kosul: () => true },
]

function Hareketler({ satir, onArac, duzenle, gunluk }: {
  satir: CariSatiri
  onArac: (s: AracSatiri) => void
  duzenle: Duzenle | null
  gunluk: Record<string, CariKaydi> | null
}) {
  const [gorunum, setGorunum] = useState(GORUNUMLER[0])
  const liste = satir.hareketler.filter(gorunum.kosul)
  return (
    <>
      <div className="flex flex-wrap gap-1.5 border-b px-5 py-3" role="group" aria-label="Hareket süzgeci">
        {GORUNUMLER.map((x) => (
          <Button key={x.id} size="sm" variant={x === gorunum ? 'default' : 'outline'} aria-pressed={x === gorunum} onClick={() => setGorunum(x)}>
            {x.ad} <span className="tabular-nums opacity-75">{satir.hareketler.filter(x.kosul).length}</span>
          </Button>
        ))}
      </div>
      <ul className="divide-y">
        {liste.map((x) => {
          const [etiket, ton] = hareketRozeti(x)
          const { arac } = x
          return (
            <li key={x.id} className={cn('flex gap-3 px-5 py-3', !x.acik && 'text-muted-foreground')}>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-muted-foreground tabular-nums">{tarihGoster(x.h.tarih) || 'Tarih yok'}</div>
                {arac ? (
                  <button
                    type="button" onClick={() => onArac(arac)} title="Araç kartını aç"
                    className="cursor-pointer rounded text-left text-sm break-words underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {x.h.aciklama || 'Araç kartını aç'}
                  </button>
                ) : <div className="text-sm break-words">{x.h.aciklama || '—'}</div>}
                {/* Toplu kapanışta şasi alanı virgüllü listedir; açıklamada zaten yazar. */}
                {x.h.sasi && !x.h.sasi.includes(',') && <div><SasiNo sasi={x.h.sasi} className="text-xs" /></div>}
                <div className="mt-1 flex flex-wrap gap-1">
                  <Rozet ton={ton}>{etiket}</Rozet>
                  {x.h.devirKaydi && <Rozet ton="mavi">Devir</Rozet>}
                  {usdIzi(x.h) && <Rozet ton="kirmizi" title="USD tutar € sütununa yazılmış olabilir">USD olabilir</Rozet>}
                </div>
              </div>
              <div className="shrink-0 text-right text-sm">
                {(!sifir(x.g) || sifir(x.t)) && <div><Para n={x.g} birim="€" /></div>}
                {!sifir(x.t) && <div><Para n={x.t} birim="₺" /></div>}
                {duzenle && <CariGeriAl h={x.h} duzenle={duzenle} gunluk={gunluk} />}
              </div>
            </li>
          )
        })}
        {liste.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted-foreground">Bu görünümde hareket yok.</li>}
      </ul>
    </>
  )
}

interface Props {
  cari: Record<string, CariHareket[]>
  araclar: AracSatiri[]
  meta: Record<string, FirmaMeta> | null
  bugun: Date
  secim: ListeSecimi<CariFiltre>
  onSecim: (s: ListeSecimi<CariFiltre>) => void
  onArac: (s: AracSatiri) => void
  /** Yalnızca yöneticide dolu. */
  duzenle: Duzenle | null
  gunluk: Record<string, CariKaydi> | null
}

export function CariKartlar({ cari, araclar, meta, bugun, secim, onSecim, onArac, duzenle, gunluk }: Props) {
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [acik, setAcik] = useState(false)
  const tumu = useMemo(() => cariSatirlari(cari, araclar), [cari, araclar])
  const satirlar = useMemo(
    () => tumu.filter(cariKosulu(secim.filtre)).filter((s) => !secim.arama || eslesir(cariAramaMetni(s), secim.arama)),
    [tumu, secim],
  )
  const secili = tumu.find((s) => s.id === seciliId)
  const borclu = tumu.filter(cariKosulu('borclu'))
  const alacakli = tumu.filter(cariKosulu('alacakli'))
  const cikan = tumu.filter(cariKosulu('cikan'))

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Cari Kartlar" alt={`${tarihYaz(bugun)} itibarıyla · artı bakiye firmanın borcu, eksi bakiye ön ödemesidir`}>
        <OdemesizCikisRaporu cari={cari} araclar={araclar} bugun={bugun} />
      </SayfaBasligi>
      <OzetKartlari
        secili={secim.filtre}
        onSec={(filtre) => onSecim({ ...secim, filtre })}
        kartlar={[
          { filtre: 'tumu', baslik: 'Tüm Cariler', sayi: tumu.length, alt: `Net ${ikili(tutarTopla(tumu))}`, ikon: Wallet, renk: 'text-sky-700 dark:text-sky-300' },
          { filtre: 'borclu', baslik: 'Borçlu Firma', sayi: borclu.length, alt: ikili(tutarTopla(borclu)), ikon: HandCoins, renk: 'text-amber-700 dark:text-amber-300' },
          { filtre: 'alacakli', baslik: 'Ön Ödemesi Olan', sayi: alacakli.length, alt: ikili(tutarTopla(alacakli)), ikon: PiggyBank, renk: 'text-emerald-700 dark:text-emerald-300' },
          {
            filtre: 'cikan', baslik: 'Çıkan, Ödemesiz', sayi: cikan.length, ikon: CircleAlert, renk: 'text-red-700 dark:text-red-300',
            alt: `${cikan.reduce((a, s) => a + s.cikanSayisi, 0)} kayıt kapanmamış`,
          },
        ]}
      />
      <ListeTablosu
        ad="Cari hesaplar"
        satirlar={satirlar}
        sutunlar={SUTUNLAR}
        baslangic={{ id: 'gumruk', azalan: true }}
        arama={secim.arama}
        onArama={(arama) => onSecim({ ...secim, arama })}
        aramaIpucu="Firma, şasi, açıklama ara"
        suzgec={secim.filtre}
        bosMetin={tumu.length ? 'Bu arama ve filtreye uyan cari yok.' : 'Henüz cari hareket yok.'}
        onSec={(s) => {
          setSeciliId(s.id)
          setAcik(true)
        }}
      />
      <Sheet open={acik && !!secili} onOpenChange={setAcik}>
        <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          {secili && (
            <>
              <SheetHeader className="gap-1 border-b p-5 pr-12">
                <SheetTitle className="text-lg">{secili.firma}</SheetTitle>
                <SheetDescription>{secili.hareketler.length} hareket · son {secili.sonTarih ? tarihYaz(secili.sonTarih) : '—'}</SheetDescription>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {([['Gümrük bakiyesi', secili.g, '€'], ['TSE bakiyesi', secili.t, '₺']] as const).map(([ad, n, birim]) => (
                    <div key={ad}>
                      <div className="text-xs text-muted-foreground">{ad}</div>
                      <Para n={n} birim={birim} className="text-xl font-semibold" />
                    </div>
                  ))}
                </div>
                <dl className="mt-2 text-sm">
                  <Satir ad={`Açık araç borcu (${secili.borcluArac})`}>{ikili(secili.borc)}</Satir>
                  <Satir ad="Kullanılmamış ön ödeme">{ikili(secili.avans)}</Satir>
                </dl>
                {secili.cikanSayisi > 0 && (
                  <div className="mt-2">
                    <OdemesizCikisRaporu key={secili.id} cari={cari} araclar={araclar} bugun={bugun} ilkFirma={secili.firma} />
                  </div>
                )}
              </SheetHeader>
              <div key={secili.id} className="min-h-0 flex-1 overflow-y-auto">
                {duzenle && (
                  <>
                    <CariHareketEkle firma={secili.firma} liste={cari[secili.firma]} araclar={araclar} meta={meta} duzenle={duzenle} />
                    <KayipHareketler firma={secili.firma} liste={cari[secili.firma]} gunluk={gunluk} />
                  </>
                )}
                <Hareketler satir={secili} onArac={onArac} duzenle={duzenle} gunluk={gunluk} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
