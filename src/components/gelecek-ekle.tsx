import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Duzenle } from '@/data/kaynak'
import {
  bosGiris, firmaCoz, GELECEK_DURUMLARI, gelecekEkle, girisHatasi, type GelecekGiris,
} from '@/lib/gelecek-ekle'
import { sasiTemizle } from '@/lib/bicim'
import { gondericiAdaylari, sayilanAdaylar, type Gonderen } from '@/lib/oneriler'
import { OneriAlani } from './oneri-alani'

const SECIM = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

/** Araç kayıtlarından önerilere giren alanlar. */
export interface OneriKaydi { firma?: string; marka?: string; gonderici?: string }

export function GelecekEkle({ firmalar, kayitlar, ekGonderici, bugun, duzenle, onEklendi }: {
  firmalar: string[]
  kayitlar: OneriKaydi[]
  ekGonderici: Gonderen[]
  bugun: Date
  duzenle: Duzenle
  onEklendi: (ad: string) => void
}) {
  const [acik, setAcik] = useState(false)
  const [giris, setGiris] = useState<GelecekGiris>(() => bosGiris(bugun))
  const [v2Id, setV2Id] = useState('')
  const [hata, setHata] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [listeler, setListeler] = useState<{ markalar: string[]; gonderenler: Gonderen[] }>({ markalar: [], gonderenler: [] })

  // Portaldan alınan listeler büyük olduğu için yalnız form açılınca yüklenir; alınamazsa serbest yazım sürer.
  useEffect(() => {
    if (!acik) return
    let iptal = false
    Promise.all([import('@/data/tse-markalar.json'), import('@/data/gondericiler.json')])
      .then(([m, g]) => { if (!iptal) setListeler({ markalar: m.default, gonderenler: g.default }) })
      .catch(() => {
        // Öneriler yalnız geçmiş kayıtlardan gelir.
      })
    return () => { iptal = true }
  }, [acik])

  const adaylar = useMemo(() => ({
    firma: sayilanAdaylar(firmalar, kayitlar.map((k) => k.firma).filter((f) => f && firmalar.includes(f))),
    marka: sayilanAdaylar(listeler.markalar, kayitlar.map((k) => k.marka)),
    gonderici: gondericiAdaylari([...ekGonderici, ...listeler.gonderenler], kayitlar.map((k) => k.gonderici)),
  }), [firmalar, kayitlar, ekGonderici, listeler])

  const ac = () => {
    setGiris(bosGiris(bugun))
    setV2Id(`v2-${crypto.randomUUID()}`)
    setHata('')
    setAcik(true)
  }
  const kaydet = async (e: FormEvent) => {
    e.preventDefault()
    const h = girisHatasi(giris)
    setHata(h ?? '')
    if (h) return
    setMesgul(true)
    try {
      await duzenle((depo, kim) => gelecekEkle(depo, giris, v2Id, kim, firmalar))
      setAcik(false)
      onEklendi([giris.marka, giris.model].join(' ').trim().toUpperCase())
    } catch (x) {
      setHata(x instanceof Error ? x.message : String(x))
    }
    setMesgul(false)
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
    <>
      <Button type="button" onClick={ac}><Plus /> Yeni Araç Ekle</Button>
      <Dialog open={acik} onOpenChange={(a) => { if (!mesgul) setAcik(a) }}>
        <DialogContent
          className="max-h-[92svh] overflow-y-auto sm:max-w-lg"
          // Açık öneri listesi varken Escape yalnız listeyi kapatır.
          onEscapeKeyDown={(e) => { if ((e.target as HTMLElement).getAttribute('aria-expanded') === 'true') e.preventDefault() }}
        >
          <DialogTitle>Gelecek Araç Ekle</DialogTitle>
          <DialogDescription>Firma ve marka zorunlu. Kayıt Gelecek Araçlar listesine eklenir.</DialogDescription>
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
            <OneriAlani className="sm:col-span-2" etiket="Gönderici / İhracatçı" deger={giris.gonderici} adaylar={adaylar.gonderici} onDegis={(v) => setGiris((g) => ({ ...g, gonderici: v }))} />
            {alan('gtip', 'GTİP (isteğe bağlı)', undefined, true)}
            <label className="grid gap-1 sm:col-span-2">
              <span className="text-xs text-muted-foreground">Not</span>
              <Textarea rows={2} value={giris.not} onChange={(e) => setGiris({ ...giris, not: e.target.value })} />
            </label>
            {hata && <p role="alert" className="text-sm text-red-700 sm:col-span-2 dark:text-red-300">{hata}</p>}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setAcik(false)} disabled={mesgul}>Vazgeç</Button>
              <Button type="submit" disabled={mesgul}>{mesgul ? 'Kaydediliyor…' : 'Kaydet'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
