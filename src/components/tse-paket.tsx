import { useMemo, useState } from 'react'
import type { AracSatiri } from '@/lib/arac'
import { eslesir, sasiTemizle } from '@/lib/bicim'
import { sasiAnahtari } from '@/lib/duzenle'
import { aracAramaMetni } from '@/lib/sabitler'
import { hazirlikDurumu, kontroller, mukerrerIzleri, paketListesi, sasiSayisi, type Hazirlik } from '@/lib/tse-hazirlik'
import { KopyalaDugmesi } from './kopyala-dugmesi'
import { ListeTablosu, type Sutun } from './liste-tablosu'
import { PortalBaglantisi } from './portal-baglantisi'
import { Rozet, TseRozeti } from './rozet'
import { SasiNo } from './sasi-no'
import { SayfaBasligi } from './sayfa-basligi'

const aracAdi = (s: AracSatiri) => [s.arac.marka, s.arac.model].filter(Boolean).join(' ') || 'Araç bilgisi yok'

/** Hazırlık listesi. Başvuru ve evrak üretimi mevcut portaldadır; buradan hiçbir yere gönderim yapılmaz. */
export function TsePaket({ araclar, hazirliklar, onArac }: {
  araclar: AracSatiri[]
  hazirliklar: Record<string, Hazirlik>
  onArac: (s: AracSatiri) => void
}) {
  const [arama, setArama] = useState('')
  const [kapalilar, setKapalilar] = useState(false)

  const sutunlar = useMemo<Sutun<AracSatiri>[]>(() => {
    const engelSayisi = (s: AracSatiri) => kontroller(s.arac, sasiSayisi(araclar, s.arac.sasi)).filter((k) => k.durum === 'engel').length
    const paket = (s: AracSatiri) => {
      const l = paketListesi(s.arac)
      return { var: l.filter((p) => p.durum === 'var').length, toplam: l.length }
    }
    return [
      { id: 'arac', baslik: 'Araç', deger: aracAdi, hucre: aracAdi },
      { id: 'sasi', baslik: 'Şasi', deger: (s) => s.arac.sasi || undefined, hucre: (s) => <SasiNo sasi={s.arac.sasi} /> },
      { id: 'firma', baslik: 'Firma', deger: (s) => s.arac.firma || undefined, hucre: (s) => s.arac.firma },
      { id: 'tse', baslik: 'TSE', deger: (s) => s.tse, hucre: (s) => <TseRozeti tse={s.tse} /> },
      {
        id: 'hazirlik', baslik: 'Hazırlık',
        hucre: (s) => {
          if (mukerrerIzleri(s.arac).length) return <Rozet ton="kirmizi">Başvuru izi var</Rozet>
          const onay = hazirlikDurumu(s.arac, hazirliklar[sasiAnahtari(s.arac.sasi)])
          if (onay === 'gecerli') return <Rozet ton="yesil">Onaylı</Rozet>
          const engel = engelSayisi(s)
          return engel ? <Rozet ton="turuncu">{engel} engel</Rozet> : <Rozet ton="mavi">{onay === 'eskimis' ? 'Onay eskimiş' : 'Onaya hazır'}</Rozet>
        },
      },
      { id: 'paket', baslik: "4'lü paket", deger: (s) => paket(s).var, hucre: (s) => <span className="tabular-nums">{paket(s).var} / {paket(s).toplam}</span> },
      {
        id: 'islem', baslik: 'İşlem',
        hucre: (s) => (
          <span className="flex gap-2" onClick={(e) => e.stopPropagation()}>
            {s.arac.sasi && <KopyalaDugmesi metin={sasiTemizle(s.arac.sasi)} ad="Şasi" />}
            <PortalBaglantisi sasi={s.arac.sasi} />
          </span>
        ),
      },
    ]
  }, [araclar, hazirliklar])

  const satirlar = araclar.filter((s) => (kapalilar || s.acik) && (!arama || eslesir(aracAramaMetni(s), arama)))

  return (
    <div className="grid grid-cols-1 gap-5">
      <SayfaBasligi baslik="TSE / 4'lü Paket" alt="Hazırlık ve kontrol listesi · başvuru ve evrak üretimi mevcut portalda yapılır">
        <PortalBaglantisi />
      </SayfaBasligi>
      <ListeTablosu
        ad="TSE hazırlık listesi"
        satirlar={satirlar}
        sutunlar={sutunlar}
        baslangic={{ id: 'tse', azalan: false }}
        arama={arama}
        onArama={setArama}
        aramaIpucu="Şasi, firma, marka ara"
        suzgec={String(kapalilar)}
        birim="araç"
        bosMetin="Bu aramaya uyan araç yok."
        onSec={onArac}
        araclar={(
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={kapalilar} onChange={(e) => setKapalilar(e.target.checked)} />
            Tamamlananları da göster
          </label>
        )}
      />
    </div>
  )
}
