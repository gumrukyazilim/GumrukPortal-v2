import type { AracSatiri } from './arac'
import { grupla } from './bicim'

export type OzetFiltre = 'tumu' | 'acik' | 'coklu' | 'beyansiz'

export interface OzetGrubu {
  id: string
  /** Özet beyan numarası olmayan araçların grubunda boş. */
  no: string
  araclar: AracSatiri[]
  firmalar: string[]
  antrepoda: number
  kiymette: number
  tamam: number
  ilkGelis: Date | null
  sonGelis: Date | null
}

export function ozetBeyanGrupla(satirlar: AracSatiri[]): OzetGrubu[] {
  const gruplar = grupla(satirlar, (s) => String(s.arac.ozetBeyan ?? '').replace(/\s/g, '').toUpperCase())
  return [...gruplar].map(([no, araclar]) => {
    const gelisler = araclar.flatMap((s) => s.gelis?.getTime() ?? [])
    const kiymette = araclar.filter((s) => s.kiymette).length
    const acik = araclar.filter((s) => s.acik).length
    return {
      id: no || 'beyansiz', no, araclar, kiymette,
      firmalar: [...new Set(araclar.map((s) => s.arac.firma ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
      antrepoda: acik - kiymette,
      tamam: araclar.length - acik,
      ilkGelis: gelisler.length ? new Date(Math.min(...gelisler)) : null,
      sonGelis: gelisler.length ? new Date(Math.max(...gelisler)) : null,
    }
  })
}

export const ozetKosulu = (f: OzetFiltre) => (g: OzetGrubu) =>
  f === 'tumu' || (f === 'beyansiz' ? !g.no : !!g.no && (f === 'coklu' ? g.araclar.length > 1 : g.tamam < g.araclar.length))

export const ozetAramaMetni = (g: OzetGrubu) =>
  [g.no || 'Özet Beyansız', ...g.firmalar, ...g.araclar.flatMap(({ arac: d }) => [d.sasi, d.marka, d.model])].filter(Boolean).join(' ')
