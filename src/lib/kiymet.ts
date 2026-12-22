import type { AracSatiri } from './arac'
import { kiymetGoster, sasiTemizle } from './bicim'
import type { KiymetKaydi } from './tipler'

export type KiymetFiltre = 'tumu' | 'bekleyen' | 'donen' | 'tarihsiz'

/**
 * Portalın `kiymet` kaydında veriliş/dönüş tarihi ve yazı numaraları bulunmaz;
 * bunlar şasisi aynı olan `decl` kaydından alınır.
 */
export interface KiymetSatiri {
  id: string
  kayit: KiymetKaydi
  /** Şasisi eşleşen araç; yoksa null. */
  arac: AracSatiri | null
  surec: Exclude<KiymetFiltre, 'tumu'>
  tutar: string
  /** "K.YOK", "K.VERMEDİ", "Mahrece iade" gibi açıklama. */
  yazi: string
  /** Aynı şasi listede daha önce geçti. */
  mukerrer: boolean
}

const bosMu = (v: unknown) => ['', '—'].includes(kiymetGoster(v))
/** Açık/kapalı bilgisi araç durumundan zaten görünür; geriye kalan durum metni kıymet açıklamasıdır. */
const durumYazisi = (durum: unknown) => {
  const s = String(durum ?? '').trim()
  return /^(açık|acik|kapalı|kapali)/.test(s.toLocaleLowerCase('tr')) ? '' : s
}

export function kiymetSatirlari(kayitlar: KiymetKaydi[], araclar: AracSatiri[]): KiymetSatiri[] {
  const sasiyle = new Map<string, AracSatiri>()
  for (const s of araclar) {
    const a = sasiTemizle(String(s.arac.sasi ?? ''))
    if (a && !sasiyle.has(a)) sasiyle.set(a, s)
  }
  const gorulen = new Set<string>()
  const yap = (kayit: KiymetKaydi, id: string): KiymetSatiri => {
    const anahtar = sasiTemizle(String(kayit.sasi ?? ''))
    const arac = sasiyle.get(anahtar) ?? null
    const mukerrer = anahtar !== '' && gorulen.has(anahtar)
    if (anahtar) gorulen.add(anahtar)
    const ham = bosMu(kayit.kiymet) && !bosMu(arac?.arac.kiymet) ? arac?.arac.kiymet : kayit.kiymet
    const metin = kiymetGoster(ham)
    const tutar = metin.endsWith('€') ? metin : ''
    return {
      id, kayit, arac, mukerrer, tutar,
      surec: arac?.kiymette ? 'bekleyen' : arac?.kiymetSuresi?.dondu ? 'donen' : 'tarihsiz',
      yazi: durumYazisi(kayit.durum) || (tutar || metin === '—' ? '' : metin),
    }
  }
  const satirlar = kayitlar.map((k, i) => yap(k, `k${i}`))
  // Kıymete verilmiş ama listeye düşmemiş araç gözden kaçmasın.
  for (const s of araclar) {
    if (s.arac.kiymVv && !gorulen.has(sasiTemizle(String(s.arac.sasi ?? '')))) satirlar.push(yap(s.arac, `d${s.id}`))
  }
  return satirlar
}

export const kiymetKosulu = (f: KiymetFiltre) => (s: KiymetSatiri) => f === 'tumu' || s.surec === f

export const kiymetAramaMetni = ({ kayit: k, arac, yazi }: KiymetSatiri) => {
  const d = arac?.arac
  return [k.sasi, d?.firma, k.marka, k.model, d?.beyanname, d?.kiymetYaziNo1, d?.kiymetYaziNo2, d?.kiymetGelenCevap, yazi]
    .filter(Boolean).join(' ')
}
