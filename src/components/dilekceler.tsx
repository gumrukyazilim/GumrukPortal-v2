import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Duzenle } from '@/data/kaynak'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, sasiTemizle, tarihGoster } from '@/lib/bicim'
import { aracAramaMetni } from '@/lib/sabitler'
import type { FirmaMeta } from '@/lib/tipler'
import { DilekceSekmesi } from './dilekce-sekmesi'
import { KopyalaDugmesi } from './kopyala-dugmesi'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { PortalBaglantisi } from './portal-baglantisi'
import { DurumRozeti } from './rozet'
import { SasiNo } from './sasi-no'
import { SayfaBasligi } from './sayfa-basligi'
import { TopluDilekce } from './toplu-dilekce'

const aracAdi = (s: AracSatiri) => [s.arac.marka, s.arac.model].filter(Boolean).join(' ') || 'Araç bilgisi yok'

const SUTUNLAR: Sutun<AracSatiri>[] = [
  { id: 'arac', baslik: 'Araç', deger: aracAdi, hucre: aracAdi },
  { id: 'sasi', baslik: 'Şasi', deger: (s) => s.arac.sasi || undefined, hucre: (s) => <SasiNo sasi={s.arac.sasi} /> },
  { id: 'firma', baslik: 'Firma', deger: (s) => s.arac.firma || undefined, hucre: (s) => s.arac.firma },
  { id: 'gelis', baslik: 'Geliş', deger: (s) => s.gelis?.getTime(), hucre: (s) => tarihGoster(s.arac.tarih) },
  { id: 'durum', baslik: 'Durum', hucre: (s) => <DurumRozeti satir={s} /> },
]

export function Dilekceler({ araclar, firmaMeta, bugun, duzenle }: {
  araclar: AracSatiri[]
  firmaMeta: Record<string, FirmaMeta> | null
  bugun: Date
  duzenle: Duzenle | null
}) {
  const [toplu, setToplu] = useState(false)
  const [arama, setArama] = useState('')
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const secili = araclar.find((s) => s.id === seciliId)
  const meta = firmaMeta?.[secili?.arac.firma ?? '']

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="Dilekçeler" alt={toplu
        ? 'Araçları işaretleyin, tek süre dilekçesi oluşturun · araç kayıtları değişmez'
        : 'Araç seçin, şablonu doldurun, metni kopyalayın veya yazdırın · hiçbir şey kaydedilmez'}>
        <PortalBaglantisi sasi={toplu ? undefined : secili?.arac.sasi} />
      </SayfaBasligi>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={toplu ? 'outline' : 'default'} aria-pressed={!toplu} onClick={() => setToplu(false)}>Tek araç</Button>
        <Button type="button" size="sm" variant={toplu ? 'default' : 'outline'} aria-pressed={toplu} onClick={() => setToplu(true)}>Toplu süre dilekçesi</Button>
      </div>
      {toplu ? (
        <TopluDilekce araclar={araclar} bugun={bugun} duzenle={duzenle} />
      ) : secili ? (
        <section className="min-w-0 max-w-3xl rounded-xl border bg-card text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b p-3">
            <Button type="button" variant="ghost" size="sm" onClick={() => setSeciliId(null)}><ArrowLeft /> Başka araç seç</Button>
            <span className="font-medium">{aracAdi(secili)}</span>
            <SasiNo sasi={secili.arac.sasi} />
            {secili.arac.sasi && <KopyalaDugmesi metin={sasiTemizle(secili.arac.sasi)} ad="Şasiyi kopyala" />}
          </div>
          <DilekceSekmesi
            key={`${secili.id}-${secili.arac.sasi}`} satir={secili} bugun={bugun}
            vergiNo={String(meta?.vergiNo || meta?.tcNo || '')}
          />
        </section>
      ) : (
        <ListeTablosu
          ad="Dilekçe için araç seçimi"
          satirlar={araclar.filter((s) => !arama || eslesir(aracAramaMetni(s), arama))}
          sutunlar={SUTUNLAR}
          baslangic={{ id: 'gelis', azalan: true }}
          arama={arama}
          onArama={setArama}
          aramaIpucu="Şasi, firma, marka ara"
          suzgec=""
          birim="araç"
          bosMetin="Bu aramaya uyan araç yok."
          onSec={(s) => setSeciliId(s.id)}
        />
      )}
    </div>
  )
}
