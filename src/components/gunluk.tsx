import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Duzenle } from '@/data/kaynak'
import { paraYaz } from '@/lib/bicim'
import { bedeller } from '@/lib/cari'
import type { CariKaydi } from '@/lib/cari-yaz'
import { geriAl, type DegisiklikKaydi } from '@/lib/duzenle'
import { arsivGeriAl } from '@/lib/arsiv-kapat'
import { gelecekGeriAl } from '@/lib/gelecek-islem'
import { gondericiGeriAl } from '@/lib/gonderici-ekle'
import { gelenGeriAl } from '@/lib/gelen-ekle'
import { kiymetGeriAl } from '@/lib/kiymet-temizlik'
import { hazirlikKaldir } from '@/lib/tse-hazirlik'
import { degisiklikYazisi, DURUM_ADI, geriAlinabilir, gunlukDurumlari, type GunlukDurumu } from '@/lib/gunluk'
import { GunlukGeriAl } from './cari-islem'
import { Rozet } from './rozet'
import { SayfaBasligi } from './sayfa-basligi'

function AracGeriAl({ id, hazirlik, kiymet, arsiv, gelecek, gelen, gonderici, duzenle }: { id: string; gelen?: boolean; gonderici?: boolean; hazirlik?: string; kiymet?: boolean; arsiv?: boolean; gelecek?: boolean; duzenle: Duzenle }) {
  const [onay, setOnay] = useState(false)
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState('')
  const uygula = async () => {
    setMesgul(true)
    setHata('')
    try {
      await duzenle((depo, kim) => (gelen ? gelenGeriAl(depo, id, kim) : gonderici ? gondericiGeriAl(depo, id, kim) : gelecek ? gelecekGeriAl(depo, id, kim) : arsiv ? arsivGeriAl(depo, id, kim) : kiymet ? kiymetGeriAl(depo, id, kim) : hazirlik ? hazirlikKaldir(depo, hazirlik, kim, id) : geriAl(depo, id, kim)))
    } catch (e) {
      setHata(e instanceof Error ? e.message : String(e))
    }
    setOnay(false)
    setMesgul(false)
  }
  return (
    <div>
      {onay ? (
        <span className="inline-flex gap-1">
          <Button type="button" size="sm" onClick={() => void uygula()} disabled={mesgul}>Geri almayı onayla</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOnay(false)} disabled={mesgul}>Vazgeç</Button>
        </span>
      ) : <Button type="button" size="sm" variant="ghost" onClick={() => setOnay(true)}>Geri al</Button>}
      {hata && <p role="status" className="max-w-60 text-xs text-red-700 dark:text-red-300">{hata}</p>}
    </div>
  )
}

interface Satir { id: string; hazirlik?: string; kiymet?: boolean; arsiv?: boolean; gelecek?: boolean; gelen?: boolean; gonderici?: boolean; t: number; kim: string; konu: string; yazi: string; durum: GunlukDurumu; geriAl: 'arac' | 'cari' | null }

export function Gunluk({ gunluk, cariGunluk, duzenle }: {
  gunluk: Record<string, DegisiklikKaydi>
  cariGunluk: Record<string, CariKaydi>
  duzenle: Duzenle
}) {
  const [hepsi, setHepsi] = useState(false)
  const arac = gunlukDurumlari(gunluk)
  const cari = gunlukDurumlari(cariGunluk)
  const satirlar: Satir[] = [
    ...Object.entries(gunluk).map(([id, k]): Satir => ({
      id, t: k.t, kim: k.kim, konu: k.gonderici ? `Gönderici ${k.gonderici.id}` : k.degisen[0]?.yol === 'topluDilekce' ? 'Dilekçe' : `${k.arsiv ? `Firma arşivi ${k.arsiv.firma} ·` : k.kiymet ? 'Kıymet' : k.gelecek ? 'Gelecek araç' : 'Araç'} ${k.sasi}`, yazi: degisiklikYazisi(k), durum: arac[id],
      geriAl: geriAlinabilir(k, arac[id]) && !['ihtilaf', 'topluDilekce', 'gelecekAktar'].includes(k.degisen[0]?.yol ?? '') ? 'arac' : null,
      kiymet: !!k.kiymet,
      arsiv: !!k.arsiv,
      gelecek: !!k.gelecek,
      gonderici: !!k.gonderici,
      gelen: !!k.gelen,
      ...(k.degisen[0]?.yol === 'tseHazirlik' ? { hazirlik: k.sasi } : {}),
    })),
    ...Object.entries(cariGunluk).map(([id, k]): Satir => {
      const b = bedeller(k.satir)
      return {
        id, t: k.t, kim: k.kim, konu: `Cari ${k.firma}`, durum: cari[id],
        yazi: [k.geriAlinan ? 'Hareket çıkarıldı' : 'Hareket eklendi', k.satir.aciklama, b.g && paraYaz(b.g, '€', true), b.t && paraYaz(b.t, '₺', true)].filter(Boolean).join(' · '),
        geriAl: geriAlinabilir(k, cari[id]) ? 'cari' : null,
      }
    }),
  ].sort((a, b) => b.t - a.t)
  const gizli = satirlar.filter((s) => s.durum === 'geriAlindi' || s.durum === 'geriAlma').length
  const liste = hepsi ? satirlar : satirlar.filter((s) => s.durum !== 'geriAlindi' && s.durum !== 'geriAlma')

  return (
    <div className="grid gap-5">
      <SayfaBasligi baslik="Değişiklik Günlüğü" alt="v2'de yapılan yazmalar · hiçbir satır silinmez">
        {gizli > 0 && (
          <Button type="button" size="sm" variant={hepsi ? 'default' : 'outline'} aria-pressed={hepsi} onClick={() => setHepsi(!hepsi)}>
            Geri alınanları göster ({gizli})
          </Button>
        )}
      </SayfaBasligi>
      <ul className="divide-y rounded-xl border bg-card">
        {liste.slice(0, 100).map((s) => (
          <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <div className="font-medium break-words">{s.konu}</div>
              <div className="break-words">{s.yazi}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {new Date(s.t).toLocaleString('tr-TR')} · {s.kim}
                {DURUM_ADI[s.durum] && <Rozet ton={s.durum === 'yarim' ? 'kirmizi' : 'notr'}>{DURUM_ADI[s.durum]}</Rozet>}
              </div>
            </div>
            {s.geriAl === 'arac' && <AracGeriAl id={s.id} hazirlik={s.hazirlik} kiymet={s.kiymet} arsiv={s.arsiv} gelecek={s.gelecek} gonderici={s.gonderici} gelen={s.gelen} duzenle={duzenle} />}
            {s.geriAl === 'cari' && <GunlukGeriAl id={s.id} duzenle={duzenle} />}
          </li>
        ))}
        {!liste.length && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Gösterilecek değişiklik yok.</li>}
      </ul>
    </div>
  )
}
