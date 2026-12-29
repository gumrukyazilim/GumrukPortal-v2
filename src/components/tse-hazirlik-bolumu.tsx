import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Duzenle } from '@/data/kaynak'
import type { AracSatiri } from '@/lib/arac'
import { dosyaDenetle, EN_BUYUK_MB, type DosyaSonucu } from '@/lib/dosya-denetimi'
import { sasiAnahtari } from '@/lib/duzenle'
import {
  driveAdresi, hazirlikDurumu, hazirlikKaldir, hazirlikOnayla, hazirlikOzeti, kontroller, mukerrerIzleri, paketDurumu, paketListesi,
  paketOzeti, type Hazirlik,
} from '@/lib/tse-hazirlik'
import { Bolum } from './detay'
import { KopyalaDugmesi } from './kopyala-dugmesi'

const ISARET = { tamam: '✓', uyari: '!', engel: '✕' }
const RENK = { tamam: 'text-emerald-700 dark:text-emerald-300', uyari: 'text-amber-700 dark:text-amber-300', engel: 'text-red-700 dark:text-red-300' }

export function TseHazirlikBolumu({ satir, duzenle, hazirlik, ayniSasi }: {
  satir: AracSatiri
  duzenle: Duzenle
  hazirlik: Hazirlik | undefined
  ayniSasi: number
}) {
  const d = satir.arac
  const sasi = sasiAnahtari(d.sasi)
  const [baktim, setBaktim] = useState(false)
  // Onay istenirken ekranda görülen değerler sabitlenir.
  const [onayIste, setOnayIste] = useState<{ tur: 'onayla' | 'kaldir'; gorulen: string } | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const [mesaj, setMesaj] = useState<{ hata: boolean; metin: string } | null>(null)
  const [dosyalar, setDosyalar] = useState<DosyaSonucu[]>([])

  const liste = kontroller(d, ayniSasi)
  const engel = liste.filter((k) => k.durum === 'engel').length
  const izler = mukerrerIzleri(d)
  const durum = hazirlikDurumu(d, hazirlik)
  const klasor = driveAdresi(d.evrakLink)

  const uygula = async () => {
    setMesgul(true)
    setMesaj(null)
    try {
      const istek = onayIste!
      await duzenle((depo, kim) => (istek.tur === 'kaldir' ? hazirlikKaldir(depo, sasi, kim) : hazirlikOnayla(depo, sasi, baktim, kim, istek.gorulen)))
      setMesaj({ hata: false, metin: istek.tur === 'kaldir' ? 'Hazırlık onayı kaldırıldı.' : 'Hazırlık onaylandı. Hiçbir yere gönderilmedi.' })
      setBaktim(false)
    } catch (e) {
      setMesaj({ hata: true, metin: e instanceof Error ? e.message : String(e) })
    }
    setOnayIste(null)
    setMesgul(false)
  }

  return (
    <>
      <div id="tse-hazirlik" />
      <Bolum baslik="TSE başvuru hazırlığı">
        {izler.length > 0 && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-red-900 dark:bg-red-950 dark:text-red-200">
            <b>Kilitli:</b> bu araçta başvuru izi var ({izler.join(' · ')}). Yeniden başvuru mükerrer olur.
          </p>
        )}
        <ul className="grid gap-1">
          {liste.map((k) => (
            <li key={k.ad} className="flex gap-2">
              <span aria-label={k.durum} className={`w-4 shrink-0 text-center font-bold ${RENK[k.durum]}`}>{ISARET[k.durum]}</span>
              <span className="w-28 shrink-0 text-muted-foreground">{k.ad}</span>
              <span className="min-w-0 break-words">{k.metin}</span>
            </li>
          ))}
        </ul>

        {durum !== 'yok' && (
          <p className={`mt-3 ${durum === 'gecerli' ? RENK.tamam : RENK.uyari}`}>
            {durum === 'gecerli' ? 'Hazırlık onaylı' : 'Onay geçersiz: kayıt sonradan değişmiş'} · {hazirlik!.kim} · {new Date(hazirlik!.t).toLocaleString('tr-TR')}
          </p>
        )}

        {!izler.length && durum !== 'gecerli' && (
          <label className="mt-3 flex gap-2">
            <input type="checkbox" className="mt-1" checked={baktim} onChange={(e) => setBaktim(e.target.checked)} />
            <span>Kayıtta iz yok; yine de toplu mail veya bottan gönderilmiş olabilir. Daha önce başvurulmadığını kontrol ettim.</span>
          </label>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {onayIste ? (
            <>
              <Button type="button" size="sm" onClick={() => void uygula()} disabled={mesgul}>
                {mesgul ? 'Kaydediliyor…' : onayIste.tur === 'kaldir' ? 'Kaldırmayı onayla' : 'Onayla ve kaydet'}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setOnayIste(null)} disabled={mesgul}>Vazgeç</Button>
            </>
          ) : (
            <>
              {durum !== 'gecerli' && (
                <Button type="button" size="sm" disabled={!!izler.length || !!engel || !baktim} onClick={() => { setMesaj(null); setOnayIste({ tur: 'onayla', gorulen: hazirlikOzeti(d) }) }}>
                  Hazırlığı onayla
                </Button>
              )}
              {hazirlik && (
                <Button type="button" size="sm" variant="outline" onClick={() => { setMesaj(null); setOnayIste({ tur: 'kaldir', gorulen: '' }) }}>
                  Hazırlığı kaldır
                </Button>
              )}
            </>
          )}
        </div>
        {mesaj && <p role="status" className={`mt-2 ${mesaj.hata ? RENK.engel : ''}`}>{mesaj.metin}</p>}
        <p className="mt-2 text-xs text-muted-foreground">
          Onay TSE'ye veya e-postayla hiçbir şey göndermez, yalnız v2'de kaydedilir. Eski portal ve bot bu kilidi görmez.
        </p>
      </Bolum>

      <div id="paket-listesi" />
      <Bolum baslik="4'lü paket kontrol listesi">
        <ul className="grid gap-1">
          {paketListesi(d).map((p) => (
            <li key={p.ad} className="flex flex-wrap justify-between gap-2">
              <span>{p.url ? <a className="underline" href={p.url} target="_blank" rel="noopener noreferrer">{p.ad}</a> : p.ad}
                <span className="text-xs text-muted-foreground"> · {p.grup}</span></span>
              <span className={p.durum === 'var' ? RENK.tamam : p.durum === 'yok' ? RENK.uyari : 'text-muted-foreground'}>{paketDurumu(p)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2"><KopyalaDugmesi metin={paketOzeti(d)} ad="Özeti kopyala" /></div>
      </Bolum>

      <Bolum baslik="Dosya denetimi (yükleme yapılmaz)">
        <p className="mb-2 text-xs text-muted-foreground">
          Seçtiğiniz dosyalar hiçbir yere gönderilmez. Tür, yinelenen dosya ve şasi uyumu denetlenir; {EN_BUYUK_MB} MB üstü için uyarılır. Ad önerisi portalın tarama adıyla aynıdır.
        </p>
        <Input type="file" multiple aria-label="Denetlenecek dosyalar" accept=".pdf,.jpg,.jpeg,.png,.heic,.xls,.xlsx"
          onChange={(e) => setDosyalar(dosyaDenetle([...(e.target.files ?? [])], sasi))} />
        {dosyalar.length > 0 && (
          <ul className="mt-2 grid gap-2">
            {dosyalar.map((f, i) => (
              <li key={i} className="break-all">
                <span className={f.sorunlar.length ? RENK.engel : RENK.tamam}>{f.sorunlar.length ? '✕' : '✓'}</span> {f.ad}
                <div className="text-xs text-muted-foreground">
                  {f.sorunlar.length ? f.sorunlar.join(' ') : `Önerilen ad: ${f.onerilenAd}`}
                </div>
              </li>
            ))}
          </ul>
        )}
        {klasor && (
          <Button asChild variant="outline" size="sm" className="mt-2">
            <a href={klasor} target="_blank" rel="noopener noreferrer">Drive klasörünü aç</a>
          </Button>
        )}
      </Bolum>
    </>
  )
}
