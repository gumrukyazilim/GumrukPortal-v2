/** Gelen ve Gelecek araç formlarının ortak parçaları: öneri listeleri, gönderici "+" ve GTİP alanı. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { gtipTarifesiOku, type Duzenle } from '@/data/kaynak'
import { gtipAra, gtipOnerisi, gtipRakam, tarifeHazirla, type GtipKaynak } from '@/lib/gtip-oneri'
import { ayir, gondericiAdaylari, sayilanAdaylar, type Gonderen } from '@/lib/oneriler'
import { GondericiPaneli } from './gonderici-ekle'
import { OneriAlani } from './oneri-alani'

/** Araç kayıtlarından önerilere giren alanlar. */
export interface OneriKaydi extends GtipKaynak { firma?: string; gonderici?: string }

export function useAracOnerileri(firmalar: string[], kayitlar: OneriKaydi[], ekGonderici: Gonderen[]) {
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

  return { adaylar, gomulu: listeler.gonderenler }
}

export function GondericiAlani({ deger, onDegis, oneriler, ekGonderici, duzenle, panel, setPanel, mesgul }: {
  deger: string
  onDegis: (v: string) => void
  oneriler: ReturnType<typeof useAracOnerileri>
  ekGonderici: Gonderen[]
  duzenle: Duzenle
  /** Panel açıkken form kaydedilmez; durumu form tutar. */
  panel: boolean
  setPanel: (acik: boolean) => void
  mesgul: boolean
}) {
  const [eklendi, setEklendi] = useState('')
  const kutu = useRef<HTMLDivElement>(null)
  const { adaylar, gomulu } = oneriler

  const panelBitti = (metin: string | null, yeni?: boolean) => {
    setPanel(false)
    if (metin) onDegis(metin)
    setEklendi(yeni && metin ? metin : '')
    requestAnimationFrame(() => kutu.current?.querySelector('input')?.focus())
  }

  return (
    <>
      <div className="flex items-end gap-2 sm:col-span-2" ref={kutu}>
        <OneriAlani className="min-w-0 flex-1" etiket="Gönderici / İhracatçı" deger={deger} adaylar={adaylar.gonderici} onDegis={onDegis} />
        <Button
          type="button" variant="outline" size="icon" className="size-11 shrink-0 sm:size-8" disabled={mesgul || panel}
          aria-label="Yeni gönderici ekle" title="Yeni gönderici ekle" aria-expanded={panel} onClick={() => setPanel(true)}
        >
          <Plus />
        </Button>
      </div>
      {panel && (
        <GondericiPaneli
          onDeger={adaylar.gonderici.some((a) => a.deger === deger) ? { id: '', ad: '' } : ayir(deger.trim())}
          ekGonderici={ekGonderici} gomulu={gomulu} duzenle={duzenle} onBitti={panelBitti}
        />
      )}
      {!!eklendi && <p role="status" className="text-xs text-muted-foreground sm:col-span-2">Gönderici listeye eklendi: {eklendi}</p>}
    </>
  )
}

/** Alan boşken ve dokunulmamışken marka/modelden otomatik dolar. */
export function useGtip(
  kayitlar: OneriKaydi[], marka: string, model: string, gorulen: Parameters<typeof gtipOnerisi>[3], baslangicElle: boolean,
) {
  // Kayıtta GTİP varsa ya da kullanıcı alana dokunduysa otomatik dolum yapılmaz.
  const [elle, setElle] = useState(baslangicElle)
  // Tablo alınamazsa öneriler yalnız geçmiş kayıtlardan gelir.
  const [tarife, setTarife] = useState(() => new Map<string, string>())
  useEffect(() => {
    let iptal = false
    gtipTarifesiOku().then((s) => { if (!iptal) setTarife(tarifeHazirla(s)) }).catch(() => {})
    return () => { iptal = true }
  }, [])
  const gtip = useMemo(() => gtipOnerisi(kayitlar, marka, model, gorulen, tarife), [kayitlar, marka, model, gorulen, tarife])
  return { gtip, tarife, oto: elle ? null : gtip.oto, elle: () => setElle(true) }
}

export function GtipAlani({ deger, onDegis, durum, kayittaYazilacak }: {
  deger: string
  onDegis: (v: string) => void
  durum: ReturnType<typeof useGtip>
  kayittaYazilacak?: boolean
}) {
  const { gtip, tarife, oto } = durum
  return (
    <div className="grid gap-1 sm:col-span-2">
      <OneriAlani
        etiket="GTİP (isteğe bağlı)" deger={deger} adaylar={gtip.adaylar} ara={gtipAra} tamam={(v) => !!gtipRakam(v)}
        onDegis={(v) => {
          durum.elle()
          onDegis(v)
        }}
      />
      {oto && <p className="text-xs text-sky-700 dark:text-sky-300">{oto.ipucu}{kayittaYazilacak ? '; kaydederseniz yazılır' : ''}.</p>}
      {tarife.size > 0 && !!gtipRakam(deger) && (tarife.has(gtipRakam(deger))
        ? <p className="text-xs break-words text-muted-foreground">{tarife.get(gtipRakam(deger)) ? `Tarife: ${tarife.get(gtipRakam(deger))}` : 'Bu kod tarife tablosunda var, açıklaması eksik.'}</p>
        : <p className="text-xs text-amber-700 dark:text-amber-300">Bu kod tarife tablosunda yok, kontrol edin.</p>)}
      {!!tarife.get(gtipRakam(deger)) && [...tarife.values()].filter((v) => v === tarife.get(gtipRakam(deger))).length > 1 && (
        <p className="text-xs text-amber-700 dark:text-amber-300">Aynı açıklamalı başka kod var, kontrol edin.</p>
      )}
      {!deger && gtip.uyari && <p className="text-xs text-amber-700 dark:text-amber-300">{gtip.uyari}</p>}
    </div>
  )
}
