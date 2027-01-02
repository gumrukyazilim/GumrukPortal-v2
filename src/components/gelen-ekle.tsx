import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { Duzenle } from '@/data/kaynak'
import { sasiTemizle } from '@/lib/bicim'
import {
  bosGelen, bosOnemliAlanlar, gelenEkle, gelenHatasi, SilinmisGelen, TESLIM_SEKILLERI, type GelenGiris,
} from '@/lib/gelen-ekle'
import { firmaCoz } from '@/lib/gelecek-ekle'
import type { Gonderen } from '@/lib/oneriler'
import { GondericiAlani, GtipAlani, useAracOnerileri, useGtip, type OneriKaydi } from './arac-alanlari'
import { OneriAlani } from './oneri-alani'

const SECIM = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

export function GelenFormu({ firmalar, tumFirmalar, arsivli, kayitlar, ekGonderici, bugun, duzenle, onKapat, onBitti }: {
  /** Öneri listesi: arşivlenmemiş firmalar. */
  firmalar: string[]
  /** Eşleştirme: kaydın bağlanacağı tüm adlar (arşivliler dahil). */
  tumFirmalar: string[]
  arsivli: (firma: string) => boolean
  kayitlar: OneriKaydi[]
  ekGonderici: Gonderen[]
  bugun: Date
  duzenle: Duzenle
  onKapat: () => void
  onBitti: (mesaj: string) => void
}) {
  const [giris, setGiris] = useState<GelenGiris>(() => bosGelen(bugun))
  const [hata, setHata] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [panel, setPanel] = useState(false)
  // Onay bekleyen durum; alanlar değişince onay düşer.
  const [onay, setOnay] = useState<{ bos: string[]; silinmis: boolean; imza: string } | null>(null)
  const oneriler = useAracOnerileri(firmalar, kayitlar, ekGonderici)
  const gtipDurumu = useGtip(kayitlar, giris.marka, giris.model, undefined, false)
  const son = gtipDurumu.oto ? { ...giris, gtip: gtipDurumu.oto.kod } : giris
  const sonImza = JSON.stringify(son)
  const bekleyen = onay?.imza === sonImza ? onay : null

  const kaydet = async (e: FormEvent) => {
    e.preventDefault()
    if (panel) return
    const h = gelenHatasi(son)
    setHata(h ?? '')
    if (h) return
    const bos = bosOnemliAlanlar(son)
    if (bos.length && !bekleyen) {
      setOnay({ bos, silinmis: false, imza: sonImza })
      return
    }
    setMesgul(true)
    try {
      await duzenle((depo, kim) => gelenEkle(depo, son, kim, !!bekleyen?.silinmis))
      const ad = [son.marka, son.model].join(' ').trim().toUpperCase() || sasiTemizle(son.sasi)
      onBitti(`${ad} eklendi. Geri almak için Değişiklik Günlüğü'nü kullanın.`)
    } catch (x) {
      if (x instanceof SilinmisGelen) setOnay({ bos, silinmis: true, imza: sonImza })
      else {
        setOnay(null)
        setHata(x instanceof Error ? x.message : String(x))
      }
      setMesgul(false)
    }
  }

  const alan = (ad: keyof GelenGiris, etiket: string, ek?: React.ComponentProps<'input'>, genis?: boolean) => (
    <label className={genis ? 'grid gap-1 sm:col-span-2' : 'grid gap-1'}>
      <span className="text-xs text-muted-foreground">{etiket}</span>
      <Input value={giris[ad]} onChange={(e) => setGiris({ ...giris, [ad]: e.target.value })} autoComplete="off" {...ek} />
    </label>
  )
  const firma = firmaCoz(giris.firma, tumFirmalar)
  const sasi = sasiTemizle(giris.sasi)

  return (
    <Dialog open onOpenChange={(a) => { if (!a && !mesgul && !panel) onKapat() }}>
      <DialogContent
        className="max-h-[92svh] overflow-y-auto sm:max-w-lg"
        // Açık öneri listesi varken Escape yalnız listeyi kapatır.
        onEscapeKeyDown={(e) => {
          if (panel || (e.target as HTMLElement).getAttribute('aria-expanded') === 'true') e.preventDefault()
        }}
      >
        <DialogTitle>Yeni Kayıt</DialogTitle>
        <DialogDescription>Firma, şasi ve geliş tarihi zorunlu. Kayıt Gelen Araçlar'a, firma ve kıymet listesine, cari karta eklenir.</DialogDescription>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void kaydet(e)}>
          <OneriAlani className="sm:col-span-2" etiket="Firma *" deger={giris.firma} adaylar={oneriler.adaylar.firma} onDegis={(v) => setGiris((g) => ({ ...g, firma: v }))} />
          {!!firma.ad && firma.yeni && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">Yeni firma olarak kaydedilecek: {firma.ad}</p>}
          {!!firma.ad && !firma.yeni && firma.ad !== giris.firma && <p className="text-xs text-muted-foreground sm:col-span-2">Kayıtlı firma: {firma.ad}</p>}
          {!!firma.ad && !firma.yeni && arsivli(firma.ad) && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">Bu firma arşivde: {firma.ad}</p>}
          <OneriAlani etiket="Marka" deger={giris.marka} adaylar={oneriler.adaylar.marka} onDegis={(v) => setGiris((g) => ({ ...g, marka: v }))} />
          {alan('model', 'Model')}
          {alan('yil', 'Yıl', { inputMode: 'numeric' })}
          {alan('renk', 'Renk')}
          {alan('sasi', 'Şasi No *', undefined, true)}
          {!!sasi && sasi.length !== 17 && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">Şasi {sasi.length} hane; genellikle 17 olur.</p>}
          {alan('tarih', 'Geliş tarihi *', { type: 'date' })}
          <label className="grid gap-1">
            <span className="text-xs text-muted-foreground">Teslim şekli</span>
            <select className={SECIM} value={giris.teslim} onChange={(e) => setGiris({ ...giris, teslim: e.target.value })}>
              {TESLIM_SEKILLERI.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          {alan('fatura', 'Fatura (EUR)', { inputMode: 'decimal' })}
          {alan('net', 'Net ağırlık (kg)', { inputMode: 'decimal' })}
          {alan('brut', 'IMEI numarası', { inputMode: 'numeric' })}
          {alan('ozetBeyan', 'Özet beyan no')}
          {alan('beyanname', 'Beyanname no', undefined, true)}
          <GondericiAlani
            deger={giris.gonderici} onDegis={(v) => setGiris((g) => ({ ...g, gonderici: v }))}
            oneriler={oneriler} ekGonderici={ekGonderici} duzenle={duzenle} panel={panel} setPanel={setPanel} mesgul={mesgul}
          />
          <GtipAlani deger={son.gtip} durum={gtipDurumu} onDegis={(v) => setGiris((g) => ({ ...g, gtip: v }))} />
          {bekleyen && (
            <div role="alert" className="text-sm text-amber-800 sm:col-span-2 dark:text-amber-200">
              {bekleyen.silinmis && <p>Bu şasi daha önce Gelecek Araçlar'dan silinmiş.</p>}
              {bekleyen.bos.length > 0 && <p>Boş bırakılan alanlar: {bekleyen.bos.join(', ')}.</p>}
              <p>Yine de kaydetmek için aşağıdaki düğmeye basın.</p>
            </div>
          )}
          {hata && <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-300">{hata}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={onKapat} disabled={mesgul || panel}>Vazgeç</Button>
            <Button type="submit" disabled={mesgul || panel}>{mesgul ? 'Kaydediliyor…' : bekleyen ? 'Yine de kaydet' : 'Kaydet'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
