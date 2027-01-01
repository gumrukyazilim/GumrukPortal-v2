import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Duzenle } from '@/data/kaynak'
import { gondericiEkle, gondericiHatasi, gondericiMetni, idGecerli, kartTanir, MukerrerGonderici, mukerrerGonderici } from '@/lib/gonderici-ekle'
import type { Gonderen } from '@/lib/oneriler'

/**
 * Araç formunun İÇİNDE satır içi panel: ayrı <form> yoktur, Enter ve düğmeler araç kaydını tetiklemez.
 * `onBitti` metin verirse gönderici alanına yazılır; vermezse panel yalnız kapanır.
 */
export function GondericiPaneli({ onDeger, ekGonderici, gomulu, duzenle, onBitti }: {
  /** Alana yazılmış, listede olmayan metin ("ID - AD" ise ayrılmış): ön değer olur. */
  onDeger: { id: string; ad: string }
  ekGonderici: Gonderen[]
  gomulu: Gonderen[]
  duzenle: Duzenle
  onBitti: (metin: string | null, eklendi?: boolean) => void
}) {
  const [ad, setAd] = useState(onDeger.ad)
  const [id, setId] = useState(onDeger.id)
  const panel = useRef<HTMLDivElement>(null)
  // Formun altında açılınca düğmeler görünür kalsın.
  // Süslü parantez şart: yeni tarayıcılarda scrollIntoView değer döndürür, efekt onu temizlik sayar.
  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  const [hata, setHata] = useState('')
  const [bulunan, setBulunan] = useState<Gonderen>()
  const [mesgul, setMesgul] = useState(false)
  const mukerrer = mukerrerGonderici(id, [...ekGonderici, ...gomulu]) ?? bulunan

  const ekle = async () => {
    const h = gondericiHatasi({ ad, id })
    setHata(h ?? '')
    if (h || mukerrer) return
    setMesgul(true)
    try {
      // Sabit liste yüklenemezse mükerrer denetimi yapılamaz; kaydedilmez.
      const sabit = (await import('@/data/gondericiler.json')).default
      let metin = ''
      await duzenle(async (depo, kim) => { metin = await gondericiEkle(depo, { ad, id }, sabit, kim) })
      onBitti(metin, true)
    } catch (x) {
      if (x instanceof MukerrerGonderici) setBulunan(x.kayit)
      else setHata(x instanceof Error ? x.message : String(x))
      setMesgul(false)
    }
  }
  const tus = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (!mesgul) void ekle()
    } else if (e.key === 'Escape' && !mesgul) onBitti(null)
  }

  return (
    <div ref={panel} role="group" aria-label="Yeni gönderici" data-gonderici-paneli className="grid gap-2 rounded-lg border bg-muted/40 p-3 sm:col-span-2">
      <label className="grid gap-1">
        <span className="text-xs text-muted-foreground">Firma Adı *</span>
        <Input value={ad} onChange={(e) => setAd(e.target.value)} onKeyDown={tus} autoComplete="off" autoFocus />
      </label>
      <label className="grid gap-1">
        <span className="text-xs text-muted-foreground">Firma ID Numarası *</span>
        <Input
          value={id} onKeyDown={tus} autoComplete="off" autoCapitalize="characters" placeholder="21DE000666122"
          onChange={(e) => {
            setId(e.target.value)
            setBulunan(undefined)
          }}
        />
      </label>
      {idGecerli(id) && !kartTanir(id) && !mukerrer && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Alışılmış biçimde değil (örnek 21DE000666122). Eklenebilir, ancak eski portalın beyanname kartı bunu kod olarak tanımayabilir.
        </p>
      )}
      {mukerrer && (
        <div role="alert" className="grid gap-2 text-sm text-amber-700 dark:text-amber-300">
          <p>Bu ID zaten kayıtlı: {gondericiMetni(mukerrer)}</p>
          <Button type="button" variant="outline" className="h-11 sm:h-8" onClick={() => onBitti(gondericiMetni(mukerrer))}>Bunu kullan</Button>
        </div>
      )}
      {hata && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{hata}</p>}
      <p className="text-xs text-muted-foreground">Gönderici listeye hemen kaydedilir; araç kaydından vazgeçseniz de kalır.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="h-11 sm:h-8" onClick={() => onBitti(null)} disabled={mesgul}>Kapat</Button>
        <Button type="button" className="h-11 sm:h-8" onClick={() => void ekle()} disabled={mesgul || !!mukerrer}>
          {mesgul ? 'Ekleniyor…' : 'Göndericiyi ekle'}
        </Button>
      </div>
    </div>
  )
}
