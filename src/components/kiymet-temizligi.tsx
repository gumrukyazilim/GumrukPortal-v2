import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Duzenle } from '@/data/kaynak'
import { kiymetIslemi, temizlikOnerileri, type Oneri } from '@/lib/kiymet-temizlik'
import type { KiymetKaydi } from '@/lib/tipler'

/** Yalnız yöneticiye: listedeki hatalı satırları önizleyip seçerek düzeltir. */
export function KiymetTemizligi({ kayitlar, duzenle }: { kayitlar: KiymetKaydi[]; duzenle: Duzenle }) {
  const [acik, setAcik] = useState(false)
  const [secili, setSecili] = useState<string[]>([])
  const [onay, setOnay] = useState(false)
  const [mesgul, setMesgul] = useState(false)
  const [sonuc, setSonuc] = useState('')
  const oneriler = useMemo(() => temizlikOnerileri(kayitlar as unknown as unknown[]), [kayitlar])
  const secilen = oneriler.filter((o) => secili.includes(o.id))
  const sec = (o: Oneri, evet: boolean) => {
    setOnay(false)
    setSecili((s) => (evet ? [...s, o.id] : s.filter((x) => x !== o.id)))
  }

  const uygula = async () => {
    setMesgul(true)
    setSonuc('')
    let tamam = 0
    try {
      for (const o of secilen) {
        await duzenle((depo, kim) => kiymetIslemi(depo, o.islem, kim))
        tamam++
      }
      setSonuc(`${tamam} işlem uygulandı. Değişiklik Günlüğü'nden geri alınabilir.`)
    } catch (e) {
      setSonuc(`${tamam} işlem uygulandı, sonra durdu: ${e instanceof Error ? e.message : String(e)}`)
    }
    setSecili([])
    setOnay(false)
    setMesgul(false)
  }

  return (
    <section aria-label="Kayıt temizliği" className="rounded-xl border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">Kayıt temizliği · {oneriler.length} öneri</h2>
        <Button type="button" size="sm" variant="outline" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          {acik ? 'Gizle' : 'İncele'}
        </Button>
      </div>
      {acik && (
        <div className="mt-3 grid gap-3">
          <ul className="divide-y">
            {oneriler.map((o) => (
              <li key={o.id} className="py-2">
                <label className="flex gap-2">
                  <input type="checkbox" className="mt-1" checked={secili.includes(o.id)} disabled={mesgul} onChange={(e) => sec(o, e.target.checked)} />
                  <span className="min-w-0 break-words">
                    <span className="font-medium">{o.baslik}</span>
                    <span className="block text-muted-foreground">{o.ayrinti}</span>
                  </span>
                </label>
              </li>
            ))}
            {!oneriler.length && <li className="py-2 text-muted-foreground">Sorunlu satır bulunmadı.</li>}
          </ul>
          <div className="flex flex-wrap gap-2">
            {onay ? (
              <>
                <Button type="button" size="sm" disabled={mesgul} onClick={() => void uygula()}>{secilen.length} işlemi onayla</Button>
                <Button type="button" size="sm" variant="ghost" disabled={mesgul} onClick={() => setOnay(false)}>Vazgeç</Button>
              </>
            ) : <Button type="button" size="sm" disabled={!secilen.length} onClick={() => setOnay(true)}>Seçilenleri uygula</Button>}
          </div>
        </div>
      )}
      {sonuc && <p role="status" className="mt-2">{sonuc}</p>}
    </section>
  )
}
