import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { gtipTarifesiOku, type Duzenle } from '@/data/kaynak'
import {
  bosGiris, firmaCoz, GELECEK_DURUMLARI, gelecekEkle, girisHatasi, SilinmisSasi, type GelecekGiris,
} from '@/lib/gelecek-ekle'
import { duzenlemeHatasi, gelecekDuzenle, kayittanGiris } from '@/lib/gelecek-islem'
import type { GelecekArac } from '@/lib/tipler'
import { sasiTemizle } from '@/lib/bicim'
import { gtipAra, gtipOnerisi, gtipRakam, tarifeHazirla, type GtipKaynak } from '@/lib/gtip-oneri'
import { ayir, gondericiAdaylari, sayilanAdaylar, type Gonderen } from '@/lib/oneriler'
import { GondericiPaneli } from './gonderici-ekle'
import { OneriAlani } from './oneri-alani'

const SECIM = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

/** Araç kayıtlarından önerilere giren alanlar. */
export interface OneriKaydi extends GtipKaynak { firma?: string; gonderici?: string }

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
  // Kayıtta GTİP varsa ya da kullanıcı alana dokunduysa otomatik dolum yapılmaz.
  const [gtipElle, setGtipElle] = useState(() => !!String(gorulen?.gtip ?? '').trim())
  const [eklendi, setEklendi] = useState('')
  const gondericiKutusu = useRef<HTMLDivElement>(null)
  const [listeler, setListeler] = useState<{ markalar: string[]; gonderenler: Gonderen[] }>({ markalar: [], gonderenler: [] })

  // Portaldan alınan listeler büyük olduğu için yalnız form açılınca yüklenir; alınamazsa serbest yazım sürer.
  useEffect(() => {
    let iptal = false
    Promise.all([import('@/data/tse-markalar.json'), import('@/data/gondericiler.json')])
      .then(([m, g]) => { if (!iptal) setListeler({ markalar: m.default, gonderenler: g.default }) })
      .catch(() => {
        // Öneriler yalnız geçmiş kayıtlardan gelir.
      })
    return () => { iptal = true }
  }, [])

  const adaylar = useMemo(() => ({
    firma: sayilanAdaylar(firmalar, kayitlar.map((k) => k.firma).filter((f) => f && firmalar.includes(f))),
    marka: sayilanAdaylar(listeler.markalar, kayitlar.map((k) => k.marka)),
    gonderici: gondericiAdaylari([...ekGonderici, ...listeler.gonderenler], kayitlar.map((k) => k.gonderici)),
  }), [firmalar, kayitlar, ekGonderici, listeler])

  // Tablo alınamazsa öneriler yalnız geçmiş kayıtlardan gelir.
  const [tarife, setTarife] = useState(() => new Map<string, string>())
  useEffect(() => {
    let iptal = false
    gtipTarifesiOku().then((s) => { if (!iptal) setTarife(tarifeHazirla(s)) }).catch(() => {})
    return () => { iptal = true }
  }, [])
  const gtip = useMemo(
    () => gtipOnerisi(kayitlar, giris.marka, giris.model, gorulen, tarife),
    [kayitlar, giris.marka, giris.model, gorulen, tarife],
  )
  const oto = gtipElle ? null : gtip.oto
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

  const panelBitti = (metin: string | null, yeni?: boolean) => {
    setPanel(false)
    if (metin) setGiris((g) => ({ ...g, gonderici: metin }))
    setEklendi(yeni && metin ? metin : '')
    requestAnimationFrame(() => gondericiKutusu.current?.querySelector('input')?.focus())
  }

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
            <div className="flex items-end gap-2 sm:col-span-2" ref={gondericiKutusu}>
              <OneriAlani className="min-w-0 flex-1" etiket="Gönderici / İhracatçı" deger={giris.gonderici} adaylar={adaylar.gonderici} onDegis={(v) => setGiris((g) => ({ ...g, gonderici: v }))} />
              <Button
                type="button" variant="outline" size="icon" className="size-11 shrink-0 sm:size-8" disabled={mesgul || panel}
                aria-label="Yeni gönderici ekle" title="Yeni gönderici ekle" aria-expanded={panel} onClick={() => setPanel(true)}
              >
                <Plus />
              </Button>
            </div>
            {panel && (
              <GondericiPaneli
                onDeger={adaylar.gonderici.some((a) => a.deger === giris.gonderici) ? { id: '', ad: '' } : ayir(giris.gonderici.trim())}
                ekGonderici={ekGonderici} gomulu={listeler.gonderenler} duzenle={duzenle} onBitti={panelBitti}
              />
            )}
            {!!eklendi && <p role="status" className="text-xs text-muted-foreground sm:col-span-2">Gönderici listeye eklendi: {eklendi}</p>}
            <div className="grid gap-1 sm:col-span-2">
              <OneriAlani
                etiket="GTİP (isteğe bağlı)" deger={son.gtip} adaylar={gtip.adaylar} ara={gtipAra} tamam={(v) => !!gtipRakam(v)}
                onDegis={(v) => {
                  setGtipElle(true)
                  setGiris((g) => ({ ...g, gtip: v }))
                }}
              />
              {oto && <p className="text-xs text-sky-700 dark:text-sky-300">{oto.ipucu}{gorulen ? '; kaydederseniz yazılır' : ''}.</p>}
              {tarife.size > 0 && !!gtipRakam(son.gtip) && (tarife.has(gtipRakam(son.gtip))
                ? <p className="text-xs break-words text-muted-foreground">{tarife.get(gtipRakam(son.gtip)) ? `Tarife: ${tarife.get(gtipRakam(son.gtip))}` : 'Bu kod tarife tablosunda var, açıklaması eksik.'}</p>
                : <p className="text-xs text-amber-700 dark:text-amber-300">Bu kod tarife tablosunda yok, kontrol edin.</p>)}
              {!!tarife.get(gtipRakam(son.gtip)) && [...tarife.values()].filter((v) => v === tarife.get(gtipRakam(son.gtip))).length > 1 && (
                <p className="text-xs text-amber-700 dark:text-amber-300">Aynı açıklamalı başka kod var, kontrol edin.</p>
              )}
              {!son.gtip && gtip.uyari && <p className="text-xs text-amber-700 dark:text-amber-300">{gtip.uyari}</p>}
            </div>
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
