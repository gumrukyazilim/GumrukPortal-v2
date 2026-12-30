import type { Arac } from './tipler'

export interface EvrakDosyasi {
  /** Google Drive dosya kimliği. */
  id: string
  ad: string
  /** Portalın dosyayı taradığı an; adsız dosyaları ayırt etmeye yarar. */
  zaman?: number
}

const KIMLIK = /^[\w-]{20,60}$/
const PAKET = [['apmUrl', 'APM'], ['egzozUrl', 'Egzoz belgesi'], ['ulmUrl', 'ULM raporu'], ['tutanakUrl', 'Tutanak']] as const
const BELGE = [
  ['tseEgzozPdfUrl', 'Egzoz belgesi'], ['tseRaporPdfUrl', 'TSE raporu'], ['ulmPdfUrl', 'ULM raporu'],
  ['cocUrl', 'CoC'], ['cocTrUrl', 'CoC (Türkçe)'],
] as const

const urlKimligi = (url: unknown) => String(url ?? '').match(/^https:\/\/(?:drive|docs)\.google\.com\/.*?\/d\/([\w-]{20,60})/)?.[1]

/** Kayıtta kimliği duran bütün Drive dosyaları: taranan evraklar, evrak ajanının okudukları, TSE paketi ve belgeler. */
function tumDosyalar(d: Arac): EvrakDosyasi[] {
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
  return [...dosyalar].map(([id, ad], i) => ({ id, ad: ad || `Evrak ${i + 1}`, zaman: Number(d.taranmisEvraklar?.[id]) || undefined }))
}

/**
 * Yöneticinin kaldırdıkları ayrılır, verdiği sıra uygulanır. Sıraya girmemiş (sonradan taranan) dosyalar
 * görünsün diye başa gelir. Adlar süzmeden önce verilir; "Evrak 7" kaldırma ve sıralamayla değişmez.
 */
export function evrakListesi(d: Arac): { gorunen: EvrakDosyasi[]; kaldirilan: EvrakDosyasi[] } {
  const tumu = tumDosyalar(d)
  const sira = new Map(String(d.evrakSira ?? '').split(',').map((id, i) => [id, i]))
  const yer = (x: EvrakDosyasi) => sira.get(x.id) ?? -1
  const sirali = [...tumu].sort((a, b) => yer(a) - yer(b))
  return {
    gorunen: sirali.filter((x) => d.evrakGizli?.[x.id] !== true),
    kaldirilan: sirali.filter((x) => d.evrakGizli?.[x.id] === true),
  }
}
