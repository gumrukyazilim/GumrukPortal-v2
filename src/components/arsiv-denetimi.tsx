import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Duzenle } from '@/data/kaynak'
import { arsivKapat, arsivKayitlari, type ArsivKaydi } from '@/lib/arsiv-kapat'

/** Yalnız yöneticiye: ana listede olmayan açık arşiv kayıtlarını gösterir ve tek tek kapatır. */
export function ArsivDenetimi({ firma, duzenle }: { firma: string; duzenle: Duzenle }) {
  const [liste, setListe] = useState<ArsivKaydi[] | null>(null)
  const [onay, setOnay] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [mesaj, setMesaj] = useState('')

  const calistir = async (kapatilacak?: ArsivKaydi) => {
    setMesgul(true)
    setMesaj('')
    try {
      await duzenle(async (depo, kim) => {
        if (kapatilacak) await arsivKapat(depo, firma, kapatilacak.sasi, kim)
        setListe(await arsivKayitlari(depo, firma))
      })
      if (kapatilacak) setMesaj(`${kapatilacak.sasi} kapatıldı. Değişiklik Günlüğü'nden geri alınabilir.`)
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : String(e))
    }
    setOnay('')
    setMesgul(false)
  }

  return (
    <section aria-label="Arşiv denetimi" className="border-t px-5 py-3 text-sm">
      <Button type="button" size="sm" variant="outline" disabled={mesgul} onClick={() => void calistir()}>Arşiv kayıtlarını denetle</Button>
      {liste && (
        <ul className="mt-2 divide-y">
          {liste.map((k) => (
            <li key={k.sira} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-words">
                <span className="font-medium">{k.sasi}</span>
                <span className="block text-muted-foreground">{k.arac || 'Araç bilgisi yok'} · açık, ana listede yok</span>
              </span>
              {onay === k.sasi ? (
                <span className="inline-flex gap-1">
                  <Button type="button" size="sm" disabled={mesgul} onClick={() => void calistir(k)}>Kapatmayı onayla</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={mesgul} onClick={() => setOnay('')}>Vazgeç</Button>
                </span>
              ) : <Button type="button" size="sm" variant="ghost" onClick={() => setOnay(k.sasi)}>Kapalı yap</Button>}
            </li>
          ))}
          {!liste.length && <li className="py-2 text-muted-foreground">Ana listede olmayan açık kayıt yok.</li>}
        </ul>
      )}
      {mesaj && <p role="status" className="mt-2">{mesaj}</p>}
    </section>
  )
}
