import type { AracSatiri } from './arac'

export const PORTAL_URL = 'https://gumrukyazilim.github.io/GumrukPortal/'

export const aracAramaMetni = ({ arac: d }: AracSatiri) =>
  [d.sasi, d.firma, d.marka, d.model, d.beyanname].filter(Boolean).join(' ')

export const TUM_FIRMALAR = '__tumu__'

export const firmaListesi = (adlar: (string | undefined)[]) =>
  [...new Set(adlar.filter((a): a is string => !!a))].sort((a, b) => a.localeCompare(b, 'tr'))

/** Kıymet ve Gelecek ekranlarının süzgeci; ekranlar arasında gezerken korunur. */
export interface ListeSecimi<F extends string> {
  firma: string
  filtre: F
  arama: string
}
export const BOS_SECIM = { firma: TUM_FIRMALAR, filtre: 'tumu', arama: '' } as const
