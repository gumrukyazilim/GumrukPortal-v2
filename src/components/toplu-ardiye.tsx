import { useRef } from 'react'
import { Calculator, Printer, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { AracSatiri } from '@/lib/arac'
import { acikTarife, ardiyeTutari, ardiyeVerisi, type ArdiyeVerisi, type Tarifeler } from '@/lib/ardiye'
import { paraYaz, tarihGoster } from '@/lib/bicim'
import { topluArdiyeHatasi, topluArdiyeMetni } from '@/lib/toplu-ardiye'
import { useYazdirma } from '@/lib/yazdir'
import { ArdiyeCiktisi } from './ardiye-ciktisi'
import { ArdiyeSablonu } from './ardiye-sablonu'
import { KopyalaDugmesi } from './kopyala-dugmesi'
import { YazdirmaYardimi } from './yazdirma-yardimi'

/** Yatay A4 yüksekliği (96 dpi piksel). */
const BOY_PX = (210 * 96) / 25.4

interface Props {
  secili: AracSatiri[]
  onTemizle: () => void
  tarifeler: Tarifeler
  tarifeYedek: boolean
  bugun: Date
  vergiNo: string
}

function Pencere({ secili, tarifeler, tarifeYedek, bugun, vergiNo }: Omit<Props, 'onTemizle'>) {
  const { cikti, yardim, yazdir } = useYazdirma<{ veri: ArdiyeVerisi; olcek: number }>()
  const olcum = useRef<HTMLDivElement>(null)
  const gun = secili[0]?.gecenGun ?? 0
  const araclar = secili.map((s) => s.arac)
  const veri = ardiyeVerisi(araclar, gun, tarifeler, bugun, vergiNo)
  const birArac = ardiyeTutari(gun, acikTarife(tarifeler, bugun.getFullYear()))

  return (
    <>
      <p className="text-sm">
        <b>{veri.firma || '—'}</b> · Geliş {tarihGoster(araclar[0]?.tarih)} · {gun} gün · {veri.adet} araç
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={() => yazdir({ veri, olcek: Math.min(1, BOY_PX / (olcum.current?.offsetHeight || BOY_PX)) }, veri.dosyaAdi)}>
          <Printer /> Yazdır / PDF Kaydet
        </Button>
        <KopyalaDugmesi metin={topluArdiyeMetni(secili, tarifeler, bugun, tarifeYedek)} ad="Metin Kopyala" />
      </div>
      {yardim && <YazdirmaYardimi metin={topluArdiyeMetni(secili, tarifeler, bugun, tarifeYedek)} ad={veri.dosyaAdi} />}
      <ul className="min-h-0 overflow-y-auto rounded-lg border text-sm tabular-nums">
        {secili.map((s) => (
          <li key={s.id} className="flex items-start justify-between gap-3 border-b px-3 py-2 last:border-b-0">
            <span className="min-w-0">
              <span className="block">{[s.arac.marka, s.arac.model].filter(Boolean).join(' ') || 'Araç bilgisi yok'}</span>
              <span className="block text-xs break-all text-muted-foreground">{s.arac.sasi || 'Şasi yok'}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block">{paraYaz(birArac, '₺')}</span>
              <span className="block text-xs text-muted-foreground">{gun} gün</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-3 text-base font-semibold tabular-nums">
        <span>Genel toplam</span><span>{paraYaz(veri.toplam, '₺')}</span>
      </p>
      <p className="text-xs text-muted-foreground">
        Giriş-çıkış, yükleme ve KDV dahil değildir.
        {tarifeYedek && ' Güncel tarife okunamadı; 2026 yedek tarifesiyle hesaplandı.'}
      </p>
      {/* Yalnız yazdırmadan önce yükseklik ölçmek için. */}
      <div aria-hidden className="pointer-events-none invisible fixed top-0 -left-[9999px] w-[297mm]">
        <div ref={olcum}><ArdiyeSablonu v={veri} /></div>
      </div>
      {cikti && <ArdiyeCiktisi v={cikti.veri} olcek={cikti.olcek} />}
    </>
  )
}

/** Seçim çubuğu; seçim yoksa görünmez. */
export function TopluArdiye({ onTemizle, ...p }: Props) {
  if (!p.secili.length) return null
  const hata = topluArdiyeHatasi(p.secili)
  return (
    <div role="region" aria-label="Toplu ardiye" className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
      <span className="text-sm font-medium tabular-nums">{p.secili.length} araç seçili</span>
      <Dialog>
        <DialogTrigger asChild>
          <Button type="button" size="sm" disabled={!!hata}><Calculator /> Toplu ardiye hesapla</Button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Toplu ardiye</DialogTitle>
            <DialogDescription>Aynı firmanın aynı gün gelen araçları. Salt okunur, çıkış tarihi bugün.</DialogDescription>
          </DialogHeader>
          <Pencere {...p} />
        </DialogContent>
      </Dialog>
      <Button type="button" variant="ghost" size="sm" onClick={onTemizle}><X /> Seçimi temizle</Button>
      {hata && <p role="alert" className="w-full text-sm text-amber-700 dark:text-amber-300">{hata}</p>}
    </div>
  )
}
