import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AracSatiri } from '@/lib/arac'
import { acikTarife, ardiyeKirilimi, ardiyeMetni, ardiyeVerisi, type ArdiyeVerisi, type Tarifeler } from '@/lib/ardiye'
import { paraYaz } from '@/lib/bicim'
import { useYazdirma } from '@/lib/yazdir'
import { ArdiyeCiktisi } from './ardiye-ciktisi'
import { KopyalaDugmesi } from './kopyala-dugmesi'
import { YazdirmaYardimi } from './yazdirma-yardimi'

export function ArdiyeOzeti({ satir, tarifeler, tarifeYedek, bugun, vergiNo }: {
  satir: AracSatiri
  tarifeler: Tarifeler
  tarifeYedek: boolean
  bugun: Date
  /** Resmî tabloya yazılır; kayıtlı değilse satır boş kalır. */
  vergiNo: string
}) {
  const { cikti, yardim, yazdir } = useYazdirma<ArdiyeVerisi>()
  const veri = ardiyeVerisi(satir.arac, satir.gecenGun ?? 0, tarifeler, bugun, vergiNo)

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
        <Button type="button" variant="outline" size="sm" onClick={() => yazdir(veri, veri.dosyaAdi)}><Printer /> Yazdır</Button>
      </div>
      {yardim && <div className="mt-2"><YazdirmaYardimi metin={metin} ad={veri.dosyaAdi} /></div>}
      {cikti && <ArdiyeCiktisi v={cikti} />}
    </>
  )
}
