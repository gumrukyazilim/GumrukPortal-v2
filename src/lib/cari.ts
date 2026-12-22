import type { AracSatiri } from './arac'
import { tarihOku } from './bicim'
import type { CariHareket } from './tipler'

export type CariFiltre = 'tumu' | 'borclu' | 'alacakli' | 'cikan'

export interface Tutar {
  /** Gümrük hizmeti, € */
  g: number
  /** TSE hizmeti, ₺ */
  t: number
}

export interface HareketSatiri extends Tutar {
  id: string
  h: CariHareket
  /** Bakiyeye giren, kapanmamış satır. */
  acik: boolean
  /** Araç gümrükten çıkmış ama borcu kapanmamış. */
  cikanOdemesiz: boolean
  arac: AracSatiri | null
}

export interface CariSatiri extends Tutar {
  id: string
  firma: string
  durum: 'borclu' | 'alacakli' | 'kapali'
  /** Şasiye bağlı olmayan, kullanılmamış tahsilatlar. */
  avans: Tutar
  /** Ön ödeme düşülmeden açık araç borçları. */
  borc: Tutar
  borcluArac: number
  acikSayisi: number
  cikanSayisi: number
  sonTarih: Date | null
  hareketler: HareketSatiri[]
}

const sayi = (v: unknown) => parseFloat(String(v)) || 0
const ESIK = 0.009

/** Portaldaki _cariBedellerGetir: eski (tutar + birim) ve yeni (gumrukBedeli + tseBedeli) kayıt biçimi. */
export function bedeller(h: CariHareket): Tutar {
  const g = sayi(h.gumrukBedeli)
  const t = sayi(h.tseBedeli)
  if (g || t || !h.tutar) return { g, t }
  const tutar = h.tur === 'borc' ? -sayi(h.tutar) : sayi(h.tutar)
  return ['EUR', 'USD'].includes((h.birim || 'EUR').toUpperCase()) ? { g: tutar, t: 0 } : { g: 0, t: tutar }
}

/** Portal USD tutarı da € sütununa yazar; yalnızca kayıtta izi kalmışsa anlaşılabilir. */
export const usdIzi = (h: CariHareket) => h.birim?.toUpperCase() === 'USD' || /\busd\b|\$|dolar/i.test(h.aciklama ?? '')

const sasiAnahtari = (s: unknown) => String(s ?? '').trim().toUpperCase()

export function cariSatirlari(cari: Record<string, CariHareket[]>, araclar: AracSatiri[]): CariSatiri[] {
  const sasiyle = new Map(araclar.filter((s) => s.arac.sasi).map((s) => [sasiAnahtari(s.arac.sasi), s]))
  return Object.entries(cari).filter(([, liste]) => liste.length > 0).map(([firma, liste]) => {
    const satir: CariSatiri = {
      id: firma, firma, g: 0, t: 0, durum: 'kapali', avans: { g: 0, t: 0 }, borc: { g: 0, t: 0 },
      borcluArac: 0, acikSayisi: 0, cikanSayisi: 0, sonTarih: null, hareketler: [],
    }
    liste.forEach((h, i) => {
      const { g, t } = bedeller(h)
      const acik = h.odendi !== true
      const tahsilat = h.isTahsilat === true
      const arac = sasiyle.get(sasiAnahtari(h.sasi)) ?? null
      const cikanOdemesiz = acik && !tahsilat && (h.isCikti === true || arac?.acik === false)
      satir.hareketler.push({ id: `${firma}-${i}`, h, g, t, acik, cikanOdemesiz, arac })
      const tarih = tarihOku(h.tarih)
      if (tarih && (!satir.sonTarih || tarih > satir.sonTarih)) satir.sonTarih = tarih
      if (cikanOdemesiz) satir.cikanSayisi++
      if (!acik) return
      satir.acikSayisi++
      satir.g += g
      satir.t += t
      if (!tahsilat) {
        satir.borc.g += Math.max(0, g)
        satir.borc.t += Math.max(0, t)
        if (g > 0 || t > 0) satir.borcluArac++
      } else if (!sasiAnahtari(h.sasi)) {
        satir.avans.g += Math.max(0, -g)
        satir.avans.t += Math.max(0, -t)
      }
    })
    satir.durum = satir.g < -ESIK || satir.t < -ESIK ? 'alacakli' : satir.g > ESIK || satir.t > ESIK ? 'borclu' : 'kapali'
    satir.hareketler.sort((a, b) => (tarihOku(b.h.tarih)?.getTime() ?? 0) - (tarihOku(a.h.tarih)?.getTime() ?? 0))
    return satir
  })
}

export const cariKosulu = (f: CariFiltre) => (s: CariSatiri) =>
  f === 'tumu' || (f === 'cikan' ? s.cikanSayisi > 0 : s.durum === f)

export const tutarTopla = (liste: Tutar[]): Tutar =>
  liste.reduce<Tutar>((a, b) => ({ g: a.g + b.g, t: a.t + b.t }), { g: 0, t: 0 })

export const cariAramaMetni = (s: CariSatiri) =>
  [s.firma, ...s.hareketler.flatMap(({ h }) => [h.sasi, h.aciklama])].filter(Boolean).join(' ')
