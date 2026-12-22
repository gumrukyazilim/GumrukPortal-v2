import { useMemo } from 'react'
import { Boxes, FileQuestion, Layers, Warehouse } from 'lucide-react'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, tarihYaz } from '@/lib/bicim'
import { ozetAramaMetni, ozetBeyanGrupla, ozetKosulu, type OzetFiltre, type OzetGrubu } from '@/lib/ozet-beyan'
import { firmaListesi, TUM_FIRMALAR, type ListeSecimi } from '@/lib/sabitler'
import { AracListesi } from './arac-listesi'
import { FirmaSecimi } from './firma-secimi'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { OzetKartlari } from './ozet-kartlari'
import { Rozet } from './rozet'
import { SayfaBasligi } from './sayfa-basligi'

const SUTUNLAR: Sutun<OzetGrubu>[] = [
  {
    id: 'no', baslik: 'Özet Beyan No', deger: (g) => g.no || undefined,
    hucre: (g) => (g.no
      ? <span className="font-mono text-[13px] tracking-wide">{g.no}</span>
      : <span className="font-medium">Özet Beyansız</span>),
  },
  { id: 'arac', baslik: 'Araç', deger: (g) => (g.no ? g.araclar.length : undefined), hucre: (g) => <span className="font-medium tabular-nums">{g.araclar.length}</span> },
  {
    id: 'firma', baslik: 'Firmalar', deger: (g) => (g.no ? g.firmalar[0] : undefined),
    hucre: (g) => g.firmalar.length > 0 && (
      <span className="block max-w-72 min-w-40 whitespace-normal" title={g.firmalar.join('\n')}>
        {g.firmalar.slice(0, 2).join(', ')}{g.firmalar.length > 2 && ` ve ${g.firmalar.length - 2} firma daha`}
      </span>
    ),
  },
  {
    id: 'gelis', baslik: 'Geliş', deger: (g) => (g.no ? g.sonGelis?.getTime() : undefined),
    hucre: (g) => g.ilkGelis && g.sonGelis && (
      <span className="tabular-nums">
        {g.ilkGelis.getTime() !== g.sonGelis.getTime() && `${tarihYaz(g.ilkGelis)} – `}{tarihYaz(g.sonGelis)}
      </span>
    ),
  },
  {
    id: 'durum', baslik: 'Durum Özeti', deger: (g) => (g.no ? g.araclar.length - g.tamam : undefined),
    hucre: (g) => (
      <span className="flex gap-1">
        {g.antrepoda > 0 && <Rozet ton="mavi">{g.antrepoda} antrepoda</Rozet>}
        {g.kiymette > 0 && <Rozet ton="mor">{g.kiymette} kıymette</Rozet>}
        {g.tamam > 0 && <Rozet ton="notr">{g.tamam} tamamlandı</Rozet>}
      </span>
    ),
  },
]

interface Props {
  araclar: AracSatiri[]
  bugun: Date
  secim: ListeSecimi<OzetFiltre>
  onSecim: (s: ListeSecimi<OzetFiltre>) => void
  onArac: (s: AracSatiri) => void
}

export function OzetBeyan({ araclar, bugun, secim, onSecim, onArac }: Props) {
  const firmalar = useMemo(() => firmaListesi(araclar.map((s) => s.arac.firma)), [araclar])
  // Önce gruplanır, sonra süzülür: firma seçilince aynı özet beyandaki diğer firmaların araçları kaybolmasın.
  const tumu = useMemo(() => ozetBeyanGrupla(araclar), [araclar])
  const firmaninki = useMemo(() => {
    if (secim.firma === TUM_FIRMALAR) return tumu
    const beyansiz = ozetBeyanGrupla(araclar.filter((s) => s.arac.firma === secim.firma)).filter((g) => !g.no)
    return [...tumu.filter((g) => g.no && g.firmalar.includes(secim.firma)), ...beyansiz]
  }, [tumu, araclar, secim.firma])
  const satirlar = useMemo(
    () => firmaninki.filter(ozetKosulu(secim.filtre)).filter((g) => !secim.arama || eslesir(ozetAramaMetni(g), secim.arama)),
    [firmaninki, secim.filtre, secim.arama],
  )
  const numarali = firmaninki.filter((g) => g.no)
  const say = (f: OzetFiltre) => firmaninki.filter(ozetKosulu(f)).length

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Özet Beyan Gruplama" alt={`${tarihYaz(bugun)} itibarıyla · salt okunur`}>
        <FirmaSecimi firmalar={firmalar} deger={secim.firma} onSec={(firma) => onSecim({ ...secim, firma })} />
      </SayfaBasligi>
      <OzetKartlari
        secili={secim.filtre}
        onSec={(filtre) => onSecim({ ...secim, filtre })}
        kartlar={[
          { filtre: 'tumu', baslik: 'Özet Beyan', sayi: numarali.length, alt: `${numarali.reduce((a, g) => a + g.araclar.length, 0)} araç bağlı`, ikon: Layers, renk: 'text-sky-700 dark:text-sky-300' },
          { filtre: 'acik', baslik: 'Açık Aracı Olan', sayi: say('acik'), alt: 'En az bir aracı kapanmamış', ikon: Warehouse, renk: 'text-amber-700 dark:text-amber-300' },
          { filtre: 'coklu', baslik: 'Birden Çok Araçlı', sayi: say('coklu'), alt: 'Aynı numarada 2 veya daha çok araç', ikon: Boxes, renk: 'text-violet-700 dark:text-violet-300' },
          {
            filtre: 'beyansiz', baslik: 'Özet Beyansız Araç', ikon: FileQuestion, renk: 'text-muted-foreground',
            sayi: firmaninki.find((g) => !g.no)?.araclar.length ?? 0, alt: 'Numarası girilmemiş',
          },
        ]}
      />
      <ListeTablosu
        ad="Özet beyan grupları"
        satirlar={satirlar}
        sutunlar={SUTUNLAR}
        baslangic={{ id: 'gelis', azalan: true }}
        arama={secim.arama}
        onArama={(arama) => onSecim({ ...secim, arama })}
        aramaIpucu="Özet beyan no, şasi, firma ara"
        suzgec={`${secim.firma}|${secim.filtre}`}
        birim="grup"
        bosMetin="Bu arama ve filtreye uyan özet beyan yok."
        acilim={(g) => {
          // Arama bir araca denk geldiyse yalnızca o araçlar açılır; numara veya firma aramasında tümü kalır.
          const bulunan = secim.arama ? g.araclar.filter((s) => eslesir([s.arac.sasi, s.arac.marka, s.arac.model, s.arac.firma].join(' '), secim.arama)) : []
          return <AracListesi araclar={bulunan.length ? bulunan : g.araclar} onArac={onArac} firmaGoster className="max-h-96 overflow-y-auto" />
        }}
      />
    </div>
  )
}
