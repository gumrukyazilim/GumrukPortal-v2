import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AracSatiri } from '@/lib/arac'
import { acikTarife, ardiyeKirilimi, ardiyeMetni, ardiyeVerisi, type Tarifeler } from '@/lib/ardiye'
import { paraYaz } from '@/lib/bicim'
import { ArdiyeSablonu } from './ardiye-sablonu'
import { KopyalaDugmesi } from './kopyala-dugmesi'

export function ArdiyeOzeti({ satir, tarifeler, tarifeYedek, bugun, vergiNo }: {
  satir: AracSatiri
  tarifeler: Tarifeler
  tarifeYedek: boolean
  bugun: Date
  /** Resmî tabloya yazılır; kayıtlı değilse satır boş kalır. */
  vergiNo: string
}) {
  const [yazdir, setYazdir] = useState(false)
  const veri = ardiyeVerisi(satir.arac, satir.gecenGun ?? 0, tarifeler, bugun, vergiNo)
  const { dosyaAdi } = veri
  // Çıktı alanı sayfaya girdikten sonra yazdırma penceresi açılır, kapanınca alan kaldırılır.
  useEffect(() => {
    if (!yazdir) return
    const bitti = () => setYazdir(false)
    // PDF olarak kaydedilince önerilen dosya adı sayfa başlığından gelir.
    const baslik = document.title
    document.title = dosyaAdi
    window.addEventListener('afterprint', bitti)
    window.print()
    return () => {
      window.removeEventListener('afterprint', bitti)
      document.title = baslik
    }
  }, [yazdir, dosyaAdi])

  if (!satir.gecenGun) return null
  const tarife = acikTarife(tarifeler, bugun.getFullYear())
  const metin = ardiyeMetni(satir.arac, satir.gecenGun, tarife, bugun, tarifeYedek)
  return (
    <>
      <dl className="mt-3 border-t pt-2 text-xs tabular-nums">
        {ardiyeKirilimi(satir.gecenGun, tarife).map((b) => (
          <div key={b.etiket} className="flex justify-between gap-3 py-0.5">
            <dt className="text-muted-foreground">{b.etiket}: {b.gun} gün × {paraYaz(b.birim, '₺')}</dt>
            <dd>{paraYaz(b.tutar, '₺')}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <KopyalaDugmesi metin={metin} ad="Ardiye özetini kopyala" />
        <Button type="button" variant="outline" size="sm" onClick={() => setYazdir(true)}><Printer /> Yazdır</Button>
      </div>
      {yazdir && createPortal(
        <div className="yazdirma-alani">
          <style>{'@page { size: A4 landscape; margin: 0 }'}</style>
          <ArdiyeSablonu v={veri} />
        </div>,
        document.body,
      )}
    </>
  )
}
