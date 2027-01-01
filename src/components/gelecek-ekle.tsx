import { useState, type FormEvent } from 'react'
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

const SECIM = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

export function GelecekEkle({ firmalar, bugun, duzenle, onEklendi }: {
  firmalar: string[]
  bugun: Date
  duzenle: Duzenle
  onEklendi: (ad: string) => void
}) {
  const [acik, setAcik] = useState(false)
  const [giris, setGiris] = useState<GelecekGiris>(() => bosGiris(bugun))
  const [v2Id, setV2Id] = useState('')
  const [hata, setHata] = useState('')
  const [mesgul, setMesgul] = useState(false)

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
        <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
          <DialogTitle>Gelecek Araç Ekle</DialogTitle>
          <DialogDescription>Firma ve marka zorunlu. Kayıt Gelecek Araçlar listesine eklenir.</DialogDescription>
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void kaydet(e)}>
            {alan('firma', 'Firma *', { list: 'gelecek-firmalar' }, true)}
            <datalist id="gelecek-firmalar">{firmalar.map((f) => <option key={f} value={f} />)}</datalist>
            {!!firma.ad && firma.yeni && <p className="text-xs text-amber-700 sm:col-span-2 dark:text-amber-300">Yeni firma olarak kaydedilecek: {firma.ad}</p>}
            {!!firma.ad && !firma.yeni && firma.ad !== giris.firma && <p className="text-xs text-muted-foreground sm:col-span-2">Kayıtlı firma: {firma.ad}</p>}
            {alan('marka', 'Marka *')}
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
            {alan('gonderici', 'Gönderici / İhracatçı', undefined, true)}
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
