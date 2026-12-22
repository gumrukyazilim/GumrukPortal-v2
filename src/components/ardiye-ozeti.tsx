import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AracSatiri } from '@/lib/arac'
import { ardiyeKirilimi, ardiyeMetni, type AcikTarife } from '@/lib/ardiye'
import { paraYaz } from '@/lib/bicim'
import { KopyalaDugmesi } from './kopyala-dugmesi'

export function ArdiyeOzeti({ satir, tarife, tarifeYedek, bugun }: {
  satir: AracSatiri
  tarife: AcikTarife
  tarifeYedek: boolean
  bugun: Date
}) {
  const [yazdir, setYazdir] = useState(false)
  // Çıktı alanı sayfaya girdikten sonra yazdırma penceresi açılır, kapanınca alan kaldırılır.
  useEffect(() => {
    if (!yazdir) return
    const bitti = () => setYazdir(false)
    window.addEventListener('afterprint', bitti)
    window.print()
    return () => window.removeEventListener('afterprint', bitti)
  }, [yazdir])

  if (!satir.gecenGun) return null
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
      {yazdir && createPortal(<pre className="yazdirma-alani">{metin}</pre>, document.body)}
    </>
  )
}
