import type { AracSatiri } from './arac'
import { grupla } from './bicim'
import type { GelecekSatiri } from './gelecek'
import type { FirmaMeta } from './tipler'

export type FirmaFiltre = 'tumu' | 'aktif' | 'arsiv' | 'acikli'

export interface FirmaSatiri {
  id: string
  ad: string
  arsiv: boolean
  vergiNo: string
  tcNo: string
  araclar: AracSatiri[]
  acik: number
  /** Henüz Gelen Araçlar'a girmemiş araç sayısı. */
  gelecek: number
  toplam: number
  sonGelis: Date | null
}

const anahtar = (s: unknown) => String(s ?? '').trim().toLocaleUpperCase('tr')

/** T.C. kimlik no kişisel veridir ve portal girişinde kullanıcı adı olabilir: yalnızca son 4 hanesi gösterilir. */
export const kimlikGoster = (no: string) => (/^\d{11}$/.test(no) ? `••••••• ${no.slice(-4)}` : no)

export function firmaSatirlari(
  adlar: string[], meta: Record<string, FirmaMeta>, araclar: AracSatiri[], gelecek: GelecekSatiri[],
): FirmaSatiri[] {
  const firmaninki = grupla(araclar, (s) => anahtar(s.arac.firma))
  const bekleyen = grupla(gelecek.filter((g) => !g.geldi), (g) => anahtar(g.kayit.firma))
  const kayitli = new Set(adlar.map(anahtar))
  const eksikler = [...firmaninki.keys()].filter((a) => a && !kayitli.has(a))
  return [...adlar, ...eksikler].map((ad) => {
    const liste = firmaninki.get(anahtar(ad)) ?? []
    const gelecekSayisi = bekleyen.get(anahtar(ad))?.length ?? 0
    const gelisler = liste.flatMap((s) => s.gelis?.getTime() ?? [])
    return {
      id: ad, ad,
      arsiv: meta[ad]?.isArchived === true,
      vergiNo: kimlikGoster(String(meta[ad]?.vergiNo ?? '').trim()),
      tcNo: kimlikGoster(String(meta[ad]?.tcNo ?? '').trim()),
      araclar: liste,
      acik: liste.filter((s) => s.acik).length,
      gelecek: gelecekSayisi,
      toplam: liste.length + gelecekSayisi,
      sonGelis: gelisler.length ? new Date(Math.max(...gelisler)) : null,
    }
  })
}

export const firmaKosulu = (f: FirmaFiltre) => (s: FirmaSatiri) =>
  f === 'tumu' || (f === 'acikli' ? s.acik > 0 : s.arsiv === (f === 'arsiv'))
