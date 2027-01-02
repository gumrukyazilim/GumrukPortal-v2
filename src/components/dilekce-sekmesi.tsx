import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { AracSatiri } from '@/lib/arac'
import { dilekceMetni, onDoldur } from '@/lib/dilekce'
import { antetliMi } from '@/lib/dilekce-baski'
import { SABLONLAR } from '@/lib/dilekce-sablonlari'
import { Bolum } from './detay'
import { YazdirDugmesi } from './dilekce-ciktisi'
import { KopyalaDugmesi } from './kopyala-dugmesi'

export function DilekceSekmesi({ satir, vergiNo, bugun }: { satir: AracSatiri; vergiNo: string; bugun: Date }) {
  const [anahtar, setAnahtar] = useState(Object.keys(SABLONLAR)[0])
  // Yalnızca elle değiştirilenler tutulur; kayıt güncellenirse önerilen değerler de güncellenir.
  const [girilen, setGirilen] = useState<Record<string, string>>({})
  const [elle, setElle] = useState<string | null>(null)
  const degerler = { ...onDoldur(anahtar, satir, vergiNo, bugun), ...girilen }
  const metin = elle ?? dilekceMetni(anahtar, degerler, bugun)

  return (
    <>
      <Bolum baslik="Dilekçe türü (Yeşilköy Gümrük Müdürlüğü)">
        <div className="flex flex-wrap gap-2">
          {Object.entries(SABLONLAR).map(([k, s]) => (
            <Button key={k} type="button" size="sm" className="h-auto max-w-full shrink whitespace-normal py-1 text-left" variant={k === anahtar ? 'default' : 'outline'} aria-pressed={k === anahtar}
              onClick={() => { setAnahtar(k); setGirilen({}); setElle(null) }}>
              {s.baslik}
            </Button>
          ))}
        </div>
      </Bolum>
      <Bolum baslik="Alanlar">
        <div className="grid gap-2">
          {SABLONLAR[anahtar].alanlar.filter((a) => !a.hesaplanan).map((a) => (
            <label key={a.id} className="grid gap-1 text-xs text-muted-foreground">
              {a.etiket}
              <Input type={a.tip === 'date' ? 'date' : 'text'} value={degerler[a.id] ?? ''}
                onChange={(e) => { setGirilen({ ...girilen, [a.id]: e.target.value }); setElle(null) }} />
            </label>
          ))}
        </div>
      </Bolum>
      <Bolum baslik="Taslak metin">
        <Textarea aria-label="Dilekçe metni" rows={16} value={metin} onChange={(e) => setElle(e.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2">
          <KopyalaDugmesi metin={metin} ad="Metni kopyala" />
          <YazdirDugmesi metin={metin} dosyaAdi={`${SABLONLAR[anahtar].baslik} ${satir.arac.sasi ?? ''}`} antetli={antetliMi(satir.arac.firma)} />
          {elle !== null && <Button type="button" size="sm" variant="ghost" onClick={() => setElle(null)}>Şablona dön</Button>}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Taslak kaydedilmez. Göndermeden önce firmanın resmî unvanını, noktalı yerleri ve imzayı kontrol edin.</p>
      </Bolum>
    </>
  )
}
