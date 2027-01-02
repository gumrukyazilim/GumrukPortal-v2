// Ödemesiz çıkış raporu: aracı çıkmış, borcu kapanmamış cari satırlar. Salt okunur, saf hesap.
// Portalda ayrı bir alan yoktur; çıkış, `isCikti` işaretinden veya kapalı araç kaydından anlaşılır.
import type { AracSatiri } from './arac'
import { paraYaz, tarihOku, tarihYaz } from './bicim'
import { bedeller, usdIzi, type Tutar } from './cari'
import type { CariHareket } from './tipler'

export interface CikisSatiri extends Tutar {
  id: string
  firma: string
  sasi: string
  arac: string
  kayitTarihi: string
  cikisTarihi: string
  notlar: string[]
}

export interface CikisRaporu {
  /** Çıkışı ve borcu kesin olanlar; toplamlar yalnız bunlardandır. */
  kesin: CikisSatiri[]
  /** Eksik veya çelişkili kayıtlar; hiçbir toplama girmez. */
  belirsiz: CikisSatiri[]
  toplam: Tutar
  aracSayisi: number
  firmaSayisi: number
}

const ESIK = 0.009
const buyuk = (v: unknown) => String(v ?? '').trim().toUpperCase()
const birlestir = (a: string, b: string) => [...new Set([...a.split(', '), b].filter(Boolean))].join(', ')

export function odemesizCikisRaporu(cari: Record<string, CariHareket[]>, araclar: AracSatiri[], firmaSecimi = ''): CikisRaporu {
  // Aynı şasi birden fazla kayıtta olabilir; hepsi tutulur ki çelişki görülsün.
  const sasiyle = new Map<string, AracSatiri[]>()
  for (const s of araclar) {
    const k = buyuk(s.arac.sasi)
    if (k) sasiyle.set(k, [...(sasiyle.get(k) ?? []), s])
  }
  const kesin = new Map<string, CikisSatiri>()
  const belirsiz: CikisSatiri[] = []

  for (const [firma, liste] of Object.entries(cari)) {
    if (firmaSecimi && firma !== firmaSecimi) continue
    liste.forEach((h, i) => {
      if (!h || h.odendi === true || h.isTahsilat === true) return
      const sasi = buyuk(h.sasi)
      const kayitlar = sasiyle.get(sasi) ?? []
      const arac = (kayitlar.find((s) => s.arac.firma === firma) ?? kayitlar[0])?.arac
      const kapali = kayitlar.some((s) => !s.acik)
      const acik = kayitlar.some((s) => s.acik)
      // Araç kaydı bulunup açık görünüyor ve işaret de yoksa araç çıkmamıştır: olağan bekleyen borç.
      if (h.isCikti !== true && !kapali && arac) return
      const { g, t } = bedeller(h)
      const satir: CikisSatiri = {
        id: `${firma}-${i}`, firma, sasi, g, t,
        arac: [arac?.marka, arac?.model].filter(Boolean).join(' '),
        kayitTarihi: tarihOku(h.tarih) ? String(h.tarih) : '',
        cikisTarihi: String(arac?.kapanisTarih ?? '').trim(),
        notlar: usdIzi(h) ? ['USD olabilir'] : [],
      }
      const neden = !sasi ? 'Şasi yok, çıkış doğrulanamıyor'
        : sasi.includes(',') ? 'Tek satırda birden fazla şasi'
          : !arac ? (h.isCikti === true ? 'Çıkış işaretli ama araç kaydı yok' : 'Araç kaydı yok, çıkış bilinmiyor')
            : !kapali ? 'Çıkış işaretli ama araç kaydı açık'
              : acik ? 'Aynı şasinin hem açık hem kapalı kaydı var'
                : g < -ESIK || t < -ESIK ? 'Borç satırında eksi tutar'
                  : g <= ESIK && t <= ESIK ? 'Tutar girilmemiş'
                    : ''
      if (neden) {
        satir.notlar.unshift(neden)
        if (h.aciklama) satir.notlar.push(String(h.aciklama))
        belirsiz.push(satir)
        return
      }
      // Gümrük ve TSE ayrı satırlarda tutulabilir; araç başına tek satırda toplanır.
      const anahtar = `${firma}|${sasi}`
      const onceki = kesin.get(anahtar)
      if (!onceki) return void kesin.set(anahtar, satir)
      onceki.g += g
      onceki.t += t
      onceki.kayitTarihi = birlestir(onceki.kayitTarihi, satir.kayitTarihi)
      onceki.notlar = [...new Set([...onceki.notlar, ...satir.notlar])]
    })
  }

  // Aynı şasiye yazılmış, kapanmamış kısmi tahsilat borçtan düşülür.
  for (const [anahtar, satir] of kesin) {
    let g = 0
    let t = 0
    for (const h of cari[satir.firma]) {
      if (!h || h.odendi === true || h.isTahsilat !== true || buyuk(h.sasi) !== satir.sasi) continue
      const b = bedeller(h)
      g += b.g
      t += b.t
    }
    if (Math.abs(g) <= ESIK && Math.abs(t) <= ESIK) continue
    satir.g += g
    satir.t += t
    satir.notlar.push('Kısmi tahsilat düşüldü')
    if (satir.g <= ESIK && satir.t <= ESIK) {
      kesin.delete(anahtar)
      satir.notlar.unshift('Tahsilat borcu karşılıyor ama kayıt kapanmamış')
      belirsiz.push(satir)
    }
  }

  const sirala = (a: CikisSatiri, b: CikisSatiri) => a.firma.localeCompare(b.firma, 'tr') || a.sasi.localeCompare(b.sasi)
  const liste = [...kesin.values()].sort(sirala)
  for (const s of liste) if (!s.cikisTarihi) s.notlar.push('Çıkış tarihi eksik')
  return {
    kesin: liste,
    belirsiz: belirsiz.sort(sirala),
    // Kısmi tahsilat bir para biriminde fazlaysa diğer araçların borcundan düşmez.
    toplam: liste.reduce((a, s) => ({ g: a.g + Math.max(0, s.g), t: a.t + Math.max(0, s.t) }), { g: 0, t: 0 }),
    aracSayisi: new Set(liste.map((s) => s.sasi)).size,
    firmaSayisi: new Set(liste.map((s) => s.firma)).size,
  }
}

/** Yazdırılamayan telefonlar için raporun düz metni. */
export function odemesizCikisMetni(r: CikisRaporu, firma: string, bugun: Date): string {
  const satir = (s: CikisSatiri, i: number) =>
    `${i + 1}. ${s.firma} · ${s.sasi || 'şasi eksik'} · ${s.arac || '—'} · kayıt ${s.kayitTarihi || 'eksik'} · çıkış ${s.cikisTarihi || 'eksik'}` +
    ` · ${paraYaz(s.g, '€', true)} gümrük · ${paraYaz(s.t, '₺', true)} TSE${s.notlar.length ? ` · ${s.notlar.join(' · ')}` : ''}`
  return [
    `CARİ HESAP LİSTESİ · ${firma || 'Tüm firmalar'} · ${tarihYaz(bugun)}`,
    `${r.aracSayisi} araç · ${r.firmaSayisi} firma · Toplam ${paraYaz(r.toplam.g, '€', true)} gümrük, ${paraYaz(r.toplam.t, '₺', true)} TSE`,
    ...r.kesin.map(satir),
    ...(r.belirsiz.length ? [`UYARI: eksik veya belirsiz ${r.belirsiz.length} kayıt (toplama girmez)`, ...r.belirsiz.map(satir)] : []),
  ].join('\n')
}
