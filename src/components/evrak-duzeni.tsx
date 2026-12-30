import { useState } from 'react'
import { ArrowDown, ArrowUp, ListOrdered, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Duzenle } from '@/data/kaynak'
import { degerOku, degistir, EVRAK_SIRA, sasiAnahtari, type Degerler } from '@/lib/duzenle'
import { tarihYaz } from '@/lib/bicim'
import { kisaAd, kodu, type EvrakDosyasi } from '@/lib/evrak-dosyalari'
import type { Arac } from '@/lib/tipler'
import { Onizleme } from './evrak-galerisi'

const gunlukAdi = (x: EvrakDosyasi) => (x.adsiz ? x.ad : `${x.ad} (${kodu(x.id)})`)

const altBilgi = (x: EvrakDosyasi) =>
  [x.zaman && `tarama ${tarihYaz(new Date(x.zaman))}`, !x.adsiz && kodu(x.id)].filter(Boolean).join(' · ')

function Satir({ x, sasi, children }: { x: EvrakDosyasi; sasi: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2 py-1.5">
      <span className="h-12 w-12 shrink-0 overflow-hidden rounded border bg-muted">
        <Onizleme dosya={x} en={100} ad="" className="size-full object-cover object-top" />
      </span>
      <a href={`https://drive.google.com/file/d/${x.id}/view`} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 underline-offset-4 hover:underline">
        <span className="line-clamp-2 text-sm break-all" title={x.ad}>{kisaAd(x.ad, sasi)}</span>
        <span className="block text-[11px] text-muted-foreground tabular-nums">{altBilgi(x)}</span>
      </a>
      {children}
    </li>
  )
}

/** Yalnız yönetici: evrakları sıralar veya listeden kaldırır. Drive dosyasına dokunulmaz. */
export function EvrakDuzeni({ sasi, arac, dosyalar, kaldirilan, duzenle }: {
  sasi: string
  arac: Arac
  dosyalar: EvrakDosyasi[]
  kaldirilan: EvrakDosyasi[]
  duzenle: Duzenle
}) {
  const [acik, setAcik] = useState(false)
  // Sıra önce ekranda değiştirilir, tek kayıtla yazılır.
  const [taslak, setTaslak] = useState<string[] | null>(null)
  const [silinecek, setSilinecek] = useState<EvrakDosyasi | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [mesaj, setMesaj] = useState<{ hata: boolean; metin: string } | null>(null)

  if (sasiAnahtari(sasi).length < 6) return null

  const kimlikler = dosyalar.map((x) => x.id)
  // Kayıt bu arada değiştiyse (yeni tarama, başka cihaz) taslak geçersiz sayılır.
  const gecerli = taslak && taslak.length === kimlikler.length && taslak.every((id) => kimlikler.includes(id)) ? taslak : null
  const liste = gecerli ? gecerli.map((id) => dosyalar.find((x) => x.id === id)!) : dosyalar
  const degisti = !!gecerli && gecerli.join() !== kimlikler.join()

  const tasi = (i: number, yon: -1 | 1) => {
    const yeni = liste.map((x) => x.id)
    ;[yeni[i], yeni[i + yon]] = [yeni[i + yon], yeni[i]]
    setTaslak(yeni)
    setMesaj(null)
  }

  const yaz = async (yeni: Degerler, aciklama?: string) => {
    const gorulen: Degerler = Object.fromEntries(Object.keys(yeni).map((y) => [y, degerOku(arac, y)]))
    setMesgul(true)
    setMesaj(null)
    try {
      await duzenle((depo, kim) => degistir(depo, { sasi, yeni, gorulen, aciklama }, kim))
      setTaslak(null)
      setMesaj({ hata: false, metin: 'Kaydedildi.' })
    } catch (e) {
      setMesaj({ hata: true, metin: e instanceof Error ? e.message : String(e) })
    }
    setSilinecek(null)
    setMesgul(false)
  }

  return (
    <div className="mt-3 border-t pt-3">
      <Button type="button" variant="outline" size="sm" aria-expanded={acik} onClick={() => setAcik((a) => !a)}>
        <ListOrdered /> Sırala / kaldır
      </Button>
      {acik && (
        <>
          {mesaj && <p role="status" className={mesaj.hata ? 'mt-2 text-red-700 dark:text-red-300' : 'mt-2'}>{mesaj.metin}</p>}
          <ul className="mt-2 divide-y">
            {liste.map((x, i) => (
              <Satir key={x.id} x={x} sasi={sasi}>
                <Button type="button" variant="outline" size="icon-sm" aria-label={`${x.ad} yukarı`} disabled={i === 0 || mesgul} onClick={() => tasi(i, -1)}><ArrowUp /></Button>
                <Button type="button" variant="outline" size="icon-sm" aria-label={`${x.ad} aşağı`} disabled={i === liste.length - 1 || mesgul} onClick={() => tasi(i, 1)}><ArrowDown /></Button>
                <Button type="button" variant="outline" size="icon-sm" aria-label={`${x.ad} sil`} disabled={mesgul} onClick={() => setSilinecek(x)}><Trash2 /></Button>
              </Satir>
            ))}
          </ul>
          {degisti && (
            <div className="mt-2 flex gap-2">
              <Button type="button" size="sm" disabled={mesgul} onClick={() => void yaz({ [EVRAK_SIRA]: gecerli!.join(',') })}>
                {mesgul ? 'Kaydediliyor…' : 'Sırayı kaydet'}
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={mesgul} onClick={() => setTaslak(null)}>Vazgeç</Button>
            </div>
          )}
          {kaldirilan.length > 0 && (
            <>
              <p className="mt-3 text-xs font-medium text-muted-foreground">Listeden kaldırılanlar ({kaldirilan.length})</p>
              <ul className="divide-y">
                {kaldirilan.map((x) => (
                  <Satir key={x.id} x={x} sasi={sasi}>
                    <Button type="button" variant="ghost" size="sm" disabled={mesgul} onClick={() => void yaz({ [`evrakGizli/${x.id}`]: null }, gunlukAdi(x))}>
                      <RotateCcw /> Geri getir
                    </Button>
                  </Satir>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <Dialog open={!!silinecek} onOpenChange={(a) => { if (!a && !mesgul) setSilinecek(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Evrak listeden kaldırılsın mı?</DialogTitle>
            <DialogDescription>Drive dosyası silinmez, yalnız portal kaydından kaldırılır. Değişiklik Günlüğü'ne yazılır ve geri alınabilir.</DialogDescription>
          </DialogHeader>
          {silinecek && <p className="text-sm break-all">{silinecek.ad} <span className="text-muted-foreground">({altBilgi(silinecek)})</span></p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={mesgul} onClick={() => setSilinecek(null)}>Vazgeç</Button>
            <Button type="button" disabled={mesgul} onClick={() => silinecek && void yaz({ [`evrakGizli/${silinecek.id}`]: true }, gunlukAdi(silinecek))}>
              {mesgul ? 'Kaldırılıyor…' : 'Listeden kaldır'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
