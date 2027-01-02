import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Duzenle } from '@/data/kaynak'
import {
  bosGiris, firmaCoz, GELECEK_DURUMLARI, gelecekEkle, girisHatasi, SilinmisSasi, type GelecekGiris,
} from '@/lib/gelecek-ekle'
import { duzenlemeHatasi, gelecekDuzenle, kayittanGiris } from '@/lib/gelecek-islem'
import type { GelecekArac } from '@/lib/tipler'
import { sasiTemizle } from '@/lib/bicim'
import type { Gonderen } from '@/lib/oneriler'
import { GondericiAlani, GtipAlani, useAracOnerileri, useGtip, type OneriKaydi } from './arac-alanlari'
import { OneriAlani } from './oneri-alani'

export type { OneriKaydi }

const SECIM = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

/** Ekleme ve düzenleme formu. `kayit` verilirse düzenler; açıldığı andaki kopyayla çalışır. */
export function GelecekFormu({ kayit, firmalar, kayitlar, ekGonderici, bugun, duzenle, onKapat, onBitti }: {
  kayit?: GelecekArac
  firmalar: string[]
  kayitlar: OneriKaydi[]
  ekGonderici: Gonderen[]
  bugun: Date
  duzenle: Duzenle
  onKapat: () => void
  onBitti: (mesaj: string) => void
}) {
  const [gorulen] = useState(kayit)
  const [giris, setGiris] = useState<GelecekGiris>(() => (gorulen ? kayittanGiris(gorulen) : bosGiris(bugun)))
  const [v2Id] = useState(() => `v2-${crypto.randomUUID()}`)
  const [hata, setHata] = useState('')
  const [silinmis, setSilinmis] = useState(false)
  const [mesgul, setMesgul] = useState(false)
  const [panel, setPanel] = useState(false)
  const oneriler = useAracOnerileri(firmalar, kayitlar, ekGonderici)
  const { adaylar } = oneriler
  const gtipDurumu = useGtip(kayitlar, giris.marka, giris.model, gorulen, !!String(gorulen?.gtip ?? '').trim())
  const oto = gtipDurumu.oto
  /** Ekranda görünen ve kaydedilen değerler. */
  const son = oto ? { ...giris, gtip: oto.kod } : giris

  const kaydet = async (e?: FormEvent, silineniAc = false) => {
    e?.preventDefault()
    if (panel) return
    const h = gorulen ? duzenlemeHatasi(gorulen, son) : girisHatasi(son)
    setHata(h ?? '')
    setSilinmis(false)
    if (h) return
    setMesgul(true)
    try {
      await duzenle((depo, kim) => (gorulen
        ? gelecekDuzenle(depo, gorulen, son, kim, firmalar)
        : gelecekEkle(depo, son, v2Id, kim, firmalar, silineniAc)))
      const ad = [giris.marka, giris.model].join(' ').trim().toUpperCase()
      onBitti(`${ad} ${gorulen ? 'güncellendi' : 'eklendi'}. Geri almak için Değişiklik Günlüğü'nü kullanın.`)
    } catch (x) {
      setHata(x instanceof Error ? x.message : String(x))
      setSilinmis(x instanceof SilinmisSasi)
      setMesgul(false)
    }
  }

  const alan = (ad: keyof GelecekGiris, etiket: string, ek?: React.ComponentProps<'input'>, genis?: boolean) => (
    <label className={genis ? 'grid gap-1 sm:col-span-2' : 'grid gap-1'}>
      <span className="text-xs text-muted-foreground">{etiket}</span>
      <Input value={giris[ad]} onChange={(e) => setGiris({ ...giris, [ad]: e.target.value })} autoComplete="off" {...ek} />
    </label>
  )
  const firma = firmaCoz(giris.firma, firmalar)
  const sasi = sasiTemizle(giris.sasi)

  return (
    <Dialog open onOpenChange={(a) => { if (!a && !mesgul && !panel) onKapat() }}>
        <DialogContent
          className="max-h-[92svh] overflow-y-auto sm:max-w-lg"
          // Açık öneri listesi varken Escape yalnız listeyi kapatır.
          onEscapeKeyDown={(e) => {
            const hedef = e.target as HTMLElement
            if (panel || hedef.getAttribute('aria-expanded') === 'true') e.preventDefault()
          }}
        >
          <DialogTitle>{gorulen ? 'Gelecek Araç Düzenle' : 'Gelecek Araç Ekle'}</DialogTitle>
          <DialogDescription>
            {gorulen ? (oto ? 'Değiştirdiğiniz alanlar ve otomatik gelen GTİP yazılır.' : 'Yalnız değiştirdiğiniz alanlar yazılır.') : 'Firma ve marka zorunlu. Kayıt Gelecek Araçlar listesine eklenir.'}
          </DialogDescription>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void kaydet(e)}>
            <OneriAlani className="sm:col-span-2" etiket="Firma *" deger={giris.firma} adaylar={adaylar.firma} onDegis={(v) => setGiris((g) => ({ ...g, firma: v }))} />
            {!!firma.ad && firma.yeni && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">Yeni firma olarak kaydedilecek: {firma.ad}</p>}
            {!!firma.ad && !firma.yeni && firma.ad !== giris.firma && <p className="text-xs text-muted-foreground sm:col-span-2">Kayıtlı firma: {firma.ad}</p>}
            <OneriAlani etiket="Marka *" deger={giris.marka} adaylar={adaylar.marka} onDegis={(v) => setGiris((g) => ({ ...g, marka: v }))} />
            {alan('model', 'Model')}
            {alan('yil', 'Yıl', { inputMode: 'numeric' })}
            {alan('renk', 'Renk')}
            {alan('sasi', 'Şasi No', undefined, true)}
            {!!sasi && sasi.length !== 17 && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">Şasi {sasi.length} hane; genellikle 17 olur.</p>}
            {alan('fatura', 'Fatura (EUR)', { inputMode: 'decimal' })}
            {alan('cikisUlke', 'Çıkış ülkesi')}
            {alan('tahminiGelis', 'Tahmini geliş', { type: 'date' })}
            <label className="grid gap-1">
              <span className="text-xs text-muted-foreground">Durum</span>
              <select className={SECIM} value={giris.durum} onChange={(e) => setGiris({ ...giris, durum: e.target.value })}>
                {GELECEK_DURUMLARI.map(([d, ad]) => <option key={d} value={d}>{ad}</option>)}
              </select>
            </label>
            <GondericiAlani
              deger={giris.gonderici} onDegis={(v) => setGiris((g) => ({ ...g, gonderici: v }))}
              oneriler={oneriler} ekGonderici={ekGonderici} duzenle={duzenle} panel={panel} setPanel={setPanel} mesgul={mesgul}
            />
            <GtipAlani deger={son.gtip} durum={gtipDurumu} kayittaYazilacak={!!gorulen} onDegis={(v) => setGiris((g) => ({ ...g, gtip: v }))} />
            <label className="grid gap-1 sm:col-span-2">
              <span className="text-xs text-muted-foreground">Not</span>
              <Textarea rows={2} value={giris.not} onChange={(e) => setGiris({ ...giris, not: e.target.value })} />
            </label>
            {hata && <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-300">{hata}</p>}
            {silinmis && (
              <Button type="button" variant="outline" className="sm:col-span-2" disabled={mesgul} onClick={() => void kaydet(undefined, true)}>
                Silinenlerden çıkar ve ekle
              </Button>
            )}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={onKapat} disabled={mesgul || panel}>Vazgeç</Button>
              <Button type="submit" disabled={mesgul || panel}>{mesgul ? 'Kaydediliyor…' : 'Kaydet'}</Button>
            </div>
          </form>
        </DialogContent>
    </Dialog>
  )
}
