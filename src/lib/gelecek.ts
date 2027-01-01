import { gunFarki, sasiTemizle, tarihOku } from './bicim'
import type { AracSatiri } from './arac'
import { imza } from './gelecek-ekle'
import type { GelecekArac } from './tipler'

export type GelecekFiltre = 'tumu' | 'YOLDA' | 'GÜMRÜKTE' | 'kontrol'

export interface GelecekSatiri {
  id: string
  kayit: GelecekArac
  /** Şasisi Gelen Araçlar'da da var; portal bu kayıtları listede göstermez. */
  geldi: boolean
  /** Tahmini gelişe kalan gün; geçmişse eksi, tarih yoksa null. */
  kalan: number | null
}

/** Portaldaki gelecekSilinenFiltrele: silinmiş şasiler eski kopyadan geri gelmiş olsa da gösterilmez. */
export function gelecekSatirlari(
  kayitlar: GelecekArac[], silinen: Record<string, unknown>, araclar: AracSatiri[], bugun: Date,
): GelecekSatiri[] {
  const gelen = new Set(araclar.map((s) => sasiTemizle(String(s.arac.sasi ?? ''))).filter(Boolean))
  // Kimlik sıra numarasına bağlanmaz: araya kayıt girince açık ayrıntı başka araca geçmesin.
  const gorulen = new Map<string, number>()
  return kayitlar.flatMap((kayit) => {
    const sasi = sasiTemizle(String(kayit.sasi ?? ''))
    if (sasi && silinen[sasi]) return []
    const tahmini = tarihOku(kayit.tahminiGelis)
    const taban = String(kayit.v2Id || sasi || imza(kayit))
    const n = gorulen.get(taban) ?? 0
    gorulen.set(taban, n + 1)
    return [{ id: n ? `${taban}#${n}` : taban, kayit, geldi: gelen.has(sasi), kalan: tahmini ? gunFarki(tahmini, bugun) : null }]
  })
}

export const gelecekKosulu = (f: GelecekFiltre) => ({ kayit: d }: GelecekSatiri) =>
  f === 'tumu' || (f === 'kontrol' ? !!d.taslak : d.durum === f)

export const kalanMetni = (kalan: number) =>
  kalan > 0 ? `${kalan} gün kaldı` : kalan === 0 ? 'Bugün' : `${-kalan} gün gecikti`

export const gelecekAramaMetni = ({ kayit: d }: GelecekSatiri) =>
  [d.sasi, d.firma, d.marka, d.model, d.gonderici, d.cikisUlke, d.not].filter(Boolean).join(' ')
