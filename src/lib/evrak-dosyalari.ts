import type { Arac } from './tipler'

export interface EvrakDosyasi {
  /** Google Drive dosya kimliği. */
  id: string
  ad: string
}

const KIMLIK = /^[\w-]{20,60}$/
const PAKET = [['apmUrl', 'APM'], ['egzozUrl', 'Egzoz belgesi'], ['ulmUrl', 'ULM raporu'], ['tutanakUrl', 'Tutanak']] as const
const BELGE = [
  ['tseEgzozPdfUrl', 'Egzoz belgesi'], ['tseRaporPdfUrl', 'TSE raporu'], ['ulmPdfUrl', 'ULM raporu'],
  ['cocUrl', 'CoC'], ['cocTrUrl', 'CoC (Türkçe)'],
] as const

const urlKimligi = (url: unknown) => String(url ?? '').match(/^https:\/\/(?:drive|docs)\.google\.com\/.*?\/d\/([\w-]{20,60})/)?.[1]

/** Kayıtta kimliği duran bütün Drive dosyaları: taranan evraklar, evrak ajanının okudukları, TSE paketi ve belgeler. */
export function evrakDosyalari(d: Arac): EvrakDosyasi[] {
  const dosyalar = new Map<string, string>()
  const ekle = (id: string | undefined, ad = '') => {
    if (id && KIMLIK.test(id) && !dosyalar.get(id)) dosyalar.set(id, ad.trim())
  }
  for (const [k, ad] of BELGE) ekle(urlKimligi(d[k]), ad)
  for (const [k, ad] of PAKET) ekle(urlKimligi(d.tsePaket?.[k]), ad)
  for (const [id, x] of Object.entries(d.evrakAjani ?? {})) ekle(id, String(x?.ad ?? ''))
  // Zamanı yeni olan önce gelsin.
  const taranan = Object.entries(d.taranmisEvraklar ?? {}).sort((a, b) => Number(b[1]) - Number(a[1]))
  for (const [id] of taranan) ekle(id)
  return [...dosyalar].map(([id, ad], i) => ({ id, ad: ad || `Evrak ${i + 1}` }))
}
