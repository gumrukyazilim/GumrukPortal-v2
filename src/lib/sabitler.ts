import type { AracSatiri } from './arac'

export const PORTAL_URL = 'https://gumrukyazilim.github.io/GumrukPortal/'

export const aracAramaMetni = ({ arac: d }: AracSatiri) =>
  [d.sasi, d.firma, d.marka, d.model, d.beyanname].filter(Boolean).join(' ')
