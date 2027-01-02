import { useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Duzenle } from '@/data/kaynak'
import type { AracSatiri } from '@/lib/arac'
import { eslesir } from '@/lib/bicim'
import { sasiAnahtari } from '@/lib/duzenle'
import { useKopyala } from '@/lib/kopyala'
import { aracAramaMetni, firmaListesi, TUM_FIRMALAR } from '@/lib/sabitler'
import {
  gumrukAdi, seciliSatirlar, topluDilekceKaydet, topluSureMetni, uyarilar, VARSAYILAN_MAKAM,
} from '@/lib/toplu-dilekce'
import { antetliMi } from '@/lib/dilekce-baski'
import { Bolum } from './detay'
import { YazdirDugmesi } from './dilekce-ciktisi'
import { FirmaSecimi } from './firma-secimi'

const TUM_GUMRUKLER = ''

export function TopluDilekce({ araclar, bugun, duzenle }: {
  araclar: AracSatiri[]
  bugun: Date
  duzenle: Duzenle | null
}) {
  const [firma, setFirma] = useState(TUM_FIRMALAR)
  const [gumruk, setGumruk] = useState(TUM_GUMRUKLER)
  const [arama, setArama] = useState('')
  const [secim, setSecim] = useState<ReadonlySet<string>>(new Set())
  const [makam, setMakam] = useState(VARSAYILAN_MAKAM)
  const [imza, setImza] = useState('')
  // Elle düzenleme yalnız üretildiği metin için geçerlidir; seçim değişince taslak yenilenir.
  const [elle, setElle] = useState<{ temel: string; metin: string } | null>(null)
  const [gunlukDurumu, setGunlukDurumu] = useState('')
  const yazilan = useRef(new Set<string>())
  const [kopyaSonucu, kopyala] = useKopyala()

  const aciklar = araclar.filter((s) => s.acik && sasiAnahtari(s.arac.sasi).length >= 6)
  const gorunen = aciklar.filter((s) =>
    (firma === TUM_FIRMALAR || s.arac.firma === firma) &&
    (gumruk === TUM_GUMRUKLER || gumrukAdi(s) === gumruk) &&
    (!arama || eslesir(aracAramaMetni(s), arama)))
  const secili = seciliSatirlar(aciklar, secim)
  const temel = topluSureMetni(secili, { makam, imza, bugun })
  const metin = elle?.temel === temel ? elle.metin : temel

  const sec = (anahtarlar: string[], acik: boolean) => {
    const yeni = new Set(secim)
    for (const a of anahtarlar) {
      if (acik) yeni.add(a)
      else yeni.delete(a)
    }
    setSecim(yeni)
    setGunlukDurumu('')
  }

  const kopyalaVeKaydet = async () => {
    // Günlük yalnız metin gerçekten panoya yazıldıysa düşer.
    if (!(await kopyala(metin))) return setGunlukDurumu('Metin kopyalanamadı; günlüğe kayıt düşülmedi. Tekrar deneyin.')
    if (!duzenle) return setGunlukDurumu('Bu bağlantıda yazma kapalı; günlüğe kayıt düşülmedi.')
    const anahtar = `${makam.trim()}|${secili.map((s) => sasiAnahtari(s.arac.sasi)).sort().join()}`
    if (yazilan.current.has(anahtar)) return
    yazilan.current.add(anahtar)
    try {
      await duzenle((depo, kim) => topluDilekceKaydet(depo, secili, makam, kim))
      setGunlukDurumu('Değişiklik Günlüğü’ne tek özet kayıt düşüldü.')
    } catch (e) {
      yazilan.current.delete(anahtar)
      setGunlukDurumu(`Günlüğe yazılamadı: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <section className="min-w-0 max-w-3xl rounded-xl border bg-card text-sm">
      <Bolum baslik="Araç seçimi (antrepodaki araçlar)">
        <div className="flex flex-wrap items-center gap-2">
          <FirmaSecimi firmalar={firmaListesi(aciklar.map((s) => s.arac.firma))} deger={firma} onSec={setFirma} />
          <select value={gumruk} onChange={(e) => setGumruk(e.target.value)} aria-label="Gümrük filtresi" className="h-8 rounded-lg border bg-background px-2 text-sm">
            <option value={TUM_GUMRUKLER}>Tüm gümrükler</option>
            {firmaListesi(aciklar.map(gumrukAdi)).map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <Input className="w-48" aria-label="Araç ara" placeholder="Şasi, marka ara" value={arama} onChange={(e) => setArama(e.target.value)} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={!gorunen.length} onClick={() => sec(gorunen.map((s) => sasiAnahtari(s.arac.sasi)), true)}>
            Tümünü seç ({gorunen.length})
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={!secim.size} onClick={() => sec([...secim], false)}>Temizle</Button>
          <span role="status" className="text-xs text-muted-foreground">{secili.length} araç seçili</span>
        </div>
        <ul className="mt-2 max-h-72 divide-y overflow-y-auto rounded-lg border">
          {gorunen.map((s) => {
            const a = sasiAnahtari(s.arac.sasi)
            return (
              <li key={s.id}>
                <label className="flex cursor-pointer items-start gap-2 px-3 py-2 hover:bg-muted/50">
                  <input type="checkbox" className="mt-1" checked={secim.has(a)} onChange={(e) => sec([a], e.target.checked)} />
                  <span className="min-w-0 break-words">
                    <span className="font-mono text-[13px]">{s.arac.sasi}</span> · {[s.arac.marka, s.arac.model].filter(Boolean).join(' ')}
                    <span className="block text-xs text-muted-foreground">{s.arac.firma} · {gumrukAdi(s)} · son gün: {s.sonGun || '—'}</span>
                  </span>
                </label>
              </li>
            )
          })}
          {!gorunen.length && <li className="px-3 py-6 text-center text-muted-foreground">Bu süzgece uyan araç yok.</li>}
        </ul>
        {secili.length > 0 && (
          <p className="mt-2 break-words text-xs text-muted-foreground">
            Dilekçeye girecekler (süzgeçte görünmeyenler dahil): {secili.map((s) => s.arac.sasi).join(', ')}
          </p>
        )}
      </Bolum>
      <Bolum baslik="Alanlar">
        <div className="grid gap-2">
          <label className="grid gap-1 text-xs text-muted-foreground">
            Muhatap
            <Input list="dilekce-makamlari" value={makam} onChange={(e) => setMakam(e.target.value)} />
            <datalist id="dilekce-makamlari">
              <option value={VARSAYILAN_MAKAM} />
              <option value="MURATBEY GÜMRÜK MÜDÜRLÜĞÜ" />
            </datalist>
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            İmza Yetkilisi
            <Input value={imza} onChange={(e) => setImza(e.target.value)} />
          </label>
        </div>
      </Bolum>
      <Bolum baslik="Taslak metin">
        {uyarilar(secili, makam).map((u) => (
          <p key={u} role="alert" className="mb-2 rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">{u}</p>
        ))}
        {secili.length ? (
          <>
            <Textarea aria-label="Toplu dilekçe metni" rows={18} value={metin} onChange={(e) => setElle({ temel, metin: e.target.value })} />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void kopyalaVeKaydet()}>
                {kopyaSonucu === 'tamam' ? <Check /> : <Copy />}
                <span role="status">{kopyaSonucu === 'tamam' ? 'Kopyalandı' : kopyaSonucu === 'hata' ? 'Kopyalanamadı' : 'Metni kopyala'}</span>
              </Button>
              <YazdirDugmesi
                metin={metin} dosyaAdi={`Sure Uzatim Dilekcesi ${secili.length} arac`}
                antetli={secili.every((s) => antetliMi(s.arac.firma))}
              />
              {elle?.temel === temel && <Button type="button" size="sm" variant="ghost" onClick={() => setElle(null)}>Şablona dön</Button>}
            </div>
            {gunlukDurumu && <p role="status" className="mt-2 text-xs">{gunlukDurumu}</p>}
            <p className="mt-2 text-xs text-muted-foreground">Metin saklanmaz; kopyalayınca günlüğe firma, şasi listesi ve muhatap yazılır (yazdırma, metin paylaşma ve indirme günlüğe yazmaz). Göndermeden önce resmî unvanı, noktalı yerleri ve imzayı kontrol edin.</p>
          </>
        ) : <p className="text-muted-foreground">Dilekçe için en az bir araç seçin.</p>}
      </Bolum>
    </section>
  )
}
