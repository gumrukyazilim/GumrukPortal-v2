import type { Arac } from './tipler'

export interface EvrakDosyasi {
  /** Google Drive dosya kimliği. */
  id: string
  /** Kayıtlı ad; yoksa kimliğin son hanelerinden kod. */
  ad: string
  /** Kayıtta adı yok, `ad` koddur. */
  adsiz?: boolean
  /** Ad uzantısı ya da ajanın belge türü; önizleme yerine rozet olur. */
  tur?: string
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

export const kodu = (id: string) => `…${id.slice(-6)}`

/** Elle düzeltme ve OCR satırları dosya adı değildir. */
const AD_DEGIL = /^(Elle giriş|OCR)/

/** `evrakAlanlari/<belge>/<alan>/kaynak`: okunan alanın hangi dosyadan geldiği. */
function kaynakAdlari(d: Arac): Map<string, { ad: string; belge: string }> {
  const adlar = new Map<string, { ad: string; belge: string }>()
  for (const [belge, alanlar] of Object.entries(d.evrakAlanlari ?? {})) {
    for (const x of Object.values((alanlar ?? {}) as Record<string, unknown>)) {
      const k = (x as { kaynak?: { dosyaId?: unknown; ad?: unknown } } | null)?.kaynak
      const ad = String(k?.ad ?? '').trim()
      if (k?.dosyaId && ad && !AD_DEGIL.test(ad)) adlar.set(String(k.dosyaId), { ad, belge })
    }
  }
  return adlar
}

/**
 * Dar satırda ayırt edici kısım görünsün diye addaki baştaki şasi atılır. Yalnız gösterim içindir.
 */
export function kisaAd(ad: string, sasi: unknown): string {
  const s = String(sasi ?? '').trim()
  if (s.length < 6 || !ad.toUpperCase().startsWith(s.toUpperCase())) return ad
  const kalan = ad.slice(s.length).replace(/^[\s_-]+/, '')
  return kalan && !kalan.startsWith('.') ? kalan : ad
}

export const turRozeti = (x: Pick<EvrakDosyasi, 'ad' | 'tur'>) =>
  x.ad.match(/\.(pdf|jpe?g|png|heic|webp|tiff?|xlsx?|docx?|zip)$/i)?.[1].toUpperCase() ?? x.tur ?? 'Dosya'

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
  const kaynak = kaynakAdlari(d)
  return [...dosyalar].map(([id, kayitli]) => {
    const ad = kayitli || kaynak.get(id)?.ad
    return {
      id,
      ad: ad || kodu(id),
      adsiz: ad ? undefined : true,
      tur: String(d.evrakAjani?.[id]?.tur || kaynak.get(id)?.belge || '').replaceAll('_', ' ') || undefined,
      zaman: Number(d.taranmisEvraklar?.[id]) || undefined,
    }
  })
}

/**
 * Yöneticinin kaldırdıkları ayrılır, verdiği sıra uygulanır. Sıraya girmemiş (sonradan taranan) dosyalar
 * görünsün diye başa gelir. Ad kimliğe bağlıdır; kaldırma ve sıralamayla değişmez.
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
