import { useMemo, useState } from 'react'
import { Archive, Building2, Car, CircleCheck } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, tarihYaz } from '@/lib/bicim'
import { firmaKosulu, firmaSatirlari, type FirmaFiltre, type FirmaSatiri } from '@/lib/firma'
import { gelecekSatirlari } from '@/lib/gelecek'
import type { ListeSecimi } from '@/lib/sabitler'
import type { FirmaMeta, GelecekArac } from '@/lib/tipler'
import type { Duzenle } from '@/data/kaynak'
import { AracListesi } from './arac-listesi'
import { ArsivDenetimi } from './arsiv-denetimi'
import { Bolum, Satir } from './detay'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { OzetKartlari } from './ozet-kartlari'
import { Rozet } from './rozet'
import { SayfaBasligi } from './sayfa-basligi'

const ArsivRozeti = ({ arsiv }: { arsiv: boolean }) => <Rozet ton={arsiv ? 'notr' : 'yesil'}>{arsiv ? 'Arşivlendi' : 'Aktif'}</Rozet>
const sayiSutunu = (id: string, baslik: string, al: (s: FirmaSatiri) => number): Sutun<FirmaSatiri> => ({
  id, baslik, deger: al, hucre: (s) => al(s) > 0 && <span className="tabular-nums">{al(s)}</span>,
})

const SUTUNLAR: Sutun<FirmaSatiri>[] = [
  { id: 'firma', baslik: 'Firma', deger: (s) => s.ad, hucre: (s) => <div className="max-w-72 min-w-44 font-medium whitespace-normal">{s.ad}</div> },
  { id: 'durum', baslik: 'Durum', deger: (s) => Number(s.arsiv), hucre: (s) => <ArsivRozeti arsiv={s.arsiv} /> },
  sayiSutunu('toplam', 'Toplam Araç', (s) => s.toplam),
  sayiSutunu('acik', 'Açık', (s) => s.acik),
  sayiSutunu('tamam', 'Tamamlanan', (s) => s.araclar.length - s.acik),
  sayiSutunu('gelecek', 'Gelecek', (s) => s.gelecek),
  {
    id: 'son', baslik: 'Son Geliş', deger: (s) => s.sonGelis?.getTime(),
    hucre: (s) => s.sonGelis && <span className="tabular-nums">{tarihYaz(s.sonGelis)}</span>,
  },
  { id: 'vergi', baslik: 'Vergi No', hucre: (s) => s.vergiNo && <span className="tabular-nums">{s.vergiNo}</span> },
  { id: 'tc', baslik: 'T.C. No', hucre: (s) => s.tcNo && <span className="tabular-nums">{s.tcNo}</span> },
]

interface Props {
  adlar: string[]
  meta: Record<string, FirmaMeta>
  gelecek: GelecekArac[]
  silinen: Record<string, unknown>
  araclar: AracSatiri[]
  bugun: Date
  secim: ListeSecimi<FirmaFiltre>
  onSecim: (s: ListeSecimi<FirmaFiltre>) => void
  onArac: (s: AracSatiri) => void
  /** Yalnız yöneticide dolu. */
  duzenle: Duzenle | null
}

export function FirmaArsivi({ adlar, meta, gelecek, silinen, araclar, bugun, secim, onSecim, onArac, duzenle }: Props) {
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [acik, setAcik] = useState(false)
  const tumu = useMemo(
    () => firmaSatirlari(adlar, meta, araclar, gelecekSatirlari(gelecek, silinen, araclar, bugun)),
    [adlar, meta, araclar, gelecek, silinen, bugun],
  )
  const satirlar = useMemo(
    () => tumu.filter(firmaKosulu(secim.filtre)).filter((s) => !secim.arama || eslesir(`${s.ad} ${s.vergiNo}`, secim.arama)),
    [tumu, secim],
  )
  const say = (f: FirmaFiltre) => tumu.filter(firmaKosulu(f)).length
  const secili = tumu.find((s) => s.id === seciliId)

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Firma Arşivi" alt={`${tarihYaz(bugun)} itibarıyla · salt okunur`} />
      <OzetKartlari
        secili={secim.filtre}
        onSec={(filtre) => onSecim({ ...secim, filtre })}
        kartlar={[
          { filtre: 'tumu', baslik: 'Tüm Firmalar', sayi: say('tumu'), alt: `Toplam ${tumu.reduce((a, s) => a + s.toplam, 0)} araç`, ikon: Building2, renk: 'text-sky-700 dark:text-sky-300' },
          { filtre: 'aktif', baslik: 'Aktif', sayi: say('aktif'), alt: 'Arşive kaldırılmamış', ikon: CircleCheck, renk: 'text-emerald-700 dark:text-emerald-300' },
          { filtre: 'arsiv', baslik: 'Arşivlenen', sayi: say('arsiv'), alt: 'Araç geçmişi duruyor', ikon: Archive, renk: 'text-muted-foreground' },
          { filtre: 'acikli', baslik: 'Açık Aracı Olan', sayi: say('acikli'), alt: `${tumu.reduce((a, s) => a + s.acik, 0)} araç henüz kapanmadı`, ikon: Car, renk: 'text-amber-700 dark:text-amber-300' },
        ]}
      />
      <ListeTablosu
        ad="Firmalar"
        satirlar={satirlar}
        sutunlar={SUTUNLAR}
        baslangic={{ id: 'toplam', azalan: true }}
        arama={secim.arama}
        onArama={(arama) => onSecim({ ...secim, arama })}
        aramaIpucu="Firma adı, vergi no ara"
        suzgec={secim.filtre}
        bosMetin={tumu.length ? 'Bu arama ve filtreye uyan firma yok.' : 'Henüz firma kaydı yok.'}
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
                <SheetTitle className="text-lg">{secili.ad}</SheetTitle>
                <SheetDescription>{secili.toplam} araç · {secili.acik} açık</SheetDescription>
                <div className="mt-2"><ArsivRozeti arsiv={secili.arsiv} /></div>
              </SheetHeader>
              <div key={secili.id} className="min-h-0 flex-1 overflow-y-auto">
                <Bolum baslik="Firma bilgileri">
                  <dl>
                    <Satir ad="Vergi no">{secili.vergiNo}</Satir>
                    <Satir ad="T.C. no">{secili.tcNo}</Satir>
                    <Satir ad="Son geliş">{secili.sonGelis && tarihYaz(secili.sonGelis)}</Satir>
                    <Satir ad="Gelecek araç">{String(secili.gelecek)}</Satir>
                  </dl>
                </Bolum>
                {duzenle && <ArsivDenetimi firma={secili.ad} duzenle={duzenle} />}
                <h3 className="border-t px-5 pt-4 pb-1 text-xs font-medium text-muted-foreground">Gelen araçlar ({secili.araclar.length})</h3>
                {secili.araclar.length
                  ? <AracListesi araclar={secili.araclar} onArac={onArac} className="[&>li]:px-5" />
                  : <p className="px-5 py-3 text-sm text-muted-foreground">Bu firmaya ait araç yok.</p>}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
