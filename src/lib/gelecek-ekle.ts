/**
 * Gelecek araç ekleme (düzenleme, silme, aktarım ve geri alma: gelecek-islem.ts). Alanlar ve yazım biçimi portaldaki saveGelecekEntry ile aynıdır;
 * tek ek, kaydı sonradan tanımaya yarayan `v2Id`. Portaldan farkı: aynı şasi varsa birleştirmez, reddeder.
 */
import { sasiTemizle, tarihYaz } from './bicim'
import type { Depo, DegisiklikKaydi, Kim } from './duzenle'
import type { GelecekArac } from './tipler'

export const GELECEK_GUNLUK_YOLU = 'gelecekEkle'
/** Portaldaki seçenek değerleri; filtre ve rozetler bu yazıma bağlıdır. */
export const GELECEK_DURUMLARI = [['YÜKLENDI', 'Yüklendi'], ['TIRDA', 'Tırda'], ['YOLDA', 'Yolda'], ['GÜMRÜKTE', 'Gümrükte']] as const

export interface GelecekGiris {
  firma: string
  marka: string
  model: string
  yil: string
  renk: string
  sasi: string
  fatura: string
  cikisUlke: string
  /** Tarih alanının değeri: YYYY-AA-GG ya da boş. */
  tahminiGelis: string
  gonderici: string
  gtip: string
  durum: string
  not: string
}

export const bosGiris = (bugun: Date): GelecekGiris => ({
  firma: '', marka: '', model: '', yil: String(bugun.getFullYear()), renk: '', sasi: '', fatura: '',
  cikisUlke: 'Almanya', tahminiGelis: '', gonderici: '', gtip: '', durum: 'YÜKLENDI', not: '',
})

/** Portaldaki sanitizeFirmaAdi: Firebase anahtarında yasak karakterler boşluk olur. */
export const firmaTemizle = (ad: string) => ad.replace(/[./#$[\]\\]/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * Yazılan adı kayıtlı firmaya bağlar; kayıtlı ad AYNEN döner (portal araç gelince `firmData[ad]` arar).
 * Büyük/küçük harf ve İ/I farkı sayılmaz. Kayıtlı değilse Türkçe büyük harfli temiz ad.
 */
export function firmaCoz(ad: string, firmalar: string[]): { ad: string; yeni: boolean } {
  const temiz = firmaTemizle(ad)
  const sade = (x: string) => firmaTemizle(x).toLocaleUpperCase('tr').replace(/İ/g, 'I')
  const bulunan = firmalar.find((f) => f === temiz) ?? (temiz ? firmalar.find((f) => sade(f) === sade(temiz)) : undefined)
  return bulunan === undefined ? { ad: temiz.toLocaleUpperCase('tr'), yeni: true } : { ad: bulunan, yeni: false }
}

/** "45.000,50" ya da "45000,50" veya "45000.50"; anlaşılmayan yazım null (sessizce 0 yazılmaz). */
export function faturaOku(ham: string): number | null {
  const s = ham.trim()
  if (!s) return 0
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'))
  return /^\d+([.,]\d{1,2})?$/.test(s) ? Number(s.replace(',', '.')) : null
}

export function girisHatasi(g: GelecekGiris): string | null {
  if (!firmaTemizle(g.firma) || !g.marka.trim()) return 'Firma ve marka zorunlu.'
  const sasi = sasiTemizle(g.sasi)
  if (g.sasi.trim() && sasi.length < 6) return 'Şasi numarası çok kısa.'
  if (faturaOku(g.fatura) === null) return 'Fatura tutarı anlaşılamadı. Örnek: 45.000,50'
  if (g.tahminiGelis && !/^20\d{2}-\d{2}-\d{2}$/.test(g.tahminiGelis)) return 'Tahmini geliş tarihi geçersiz.'
  if (!GELECEK_DURUMLARI.some(([d]) => d === g.durum)) return 'Durum geçersiz.'
  if (Object.values(g).some((x) => x.length > 1000)) return 'Bir alan çok uzun.'
  return null
}

export function kayitKur(g: GelecekGiris, v2Id: string, bugun: Date, firmalar: string[] = []): GelecekArac {
  const hata = girisHatasi(g)
  if (hata) throw new Error(hata)
  const t = (s: string) => s.trim()
  const buyuk = (s: string) => s.trim().toUpperCase()
  return {
    firma: firmaCoz(g.firma, firmalar).ad, marka: buyuk(g.marka), model: buyuk(g.model), yil: t(g.yil),
    renk: buyuk(g.renk), sasi: buyuk(g.sasi), fatura: faturaOku(g.fatura) ?? 0, cikisUlke: t(g.cikisUlke),
    tahminiGelis: g.tahminiGelis.split('-').reverse().join('.'), gonderici: t(g.gonderici), gtip: t(g.gtip),
    durum: g.durum, not: t(g.not), eklenmeTarihi: tarihYaz(bugun), v2Id,
  }
}

export const gelecekListesi = (ham: unknown): GelecekArac[] =>
  (ham && typeof ham === 'object' ? (Object.values(ham) as (GelecekArac | null)[]) : []).filter((x): x is GelecekArac => !!x)

/** Anahtar sırasından bağımsız karşılaştırma (Firebase anahtarları sıralı döndürür). */
export const imza = (x: unknown): string =>
  x && typeof x === 'object'
    ? `{${Object.keys(x).sort().map((k) => `${k}:${imza((x as Record<string, unknown>)[k])}`).join(',')}}`
    : JSON.stringify(x) ?? ''

/** Her yazmada yalnız TEK kayıt eklenir, çıkarılır ya da değişir; diğerleri birebir ve aynı sırada kalır. */
export function gelecekFarkiUygun(mevcut: unknown, yeni: unknown): boolean {
  if (!Array.isArray(yeni)) return false
  const a = gelecekListesi(mevcut).map(imza)
  const b = yeni.map(imza)
  let on = 0
  while (on < a.length && on < b.length && a[on] === b[on]) on++
  let son = 0
  while (son < a.length - on && son < b.length - on && a[a.length - 1 - son] === b[b.length - 1 - son]) son++
  const cikan = a.length - on - son
  const giren = b.length - on - son
  return cikan <= 1 && giren <= 1 && cikan + giren > 0
}

export const ayniSasi = (x: unknown, anahtar: string) =>
  !!anahtar && sasiTemizle(String((x as { sasi?: unknown } | null)?.sasi ?? '')) === anahtar

/** Şasi silinenler listesinde: kullanıcı açıkça onaylarsa işaret kaldırılıp eklenir. */
export class SilinmisSasi extends Error {
  constructor() {
    super('Bu şasi daha önce Gelecek Araçlar\'dan silinmiş. Yine de eklemek için onaylayın.')
  }
}

export async function gelecekEkle(
  depo: Depo, giris: GelecekGiris, v2Id: string, { kim, simdi, kayitNo }: Kim, firmalar: string[] = [], silineniAc = false,
) {
  const satir = kayitKur(giris, v2Id, new Date(simdi), firmalar)
  const anahtar = sasiTemizle(String(satir.sasi))
  const isaret = anahtar ? await depo.oku(`gelecekSilinen/${anahtar}`) : null
  if (anahtar) {
    if (isaret && !silineniAc) throw new SilinmisSasi()
    if (gelecekListesi(await depo.oku('decl')).some((x) => ayniSasi(x, anahtar))) {
      throw new Error('Bu şasi Gelen Araçlar\'da kayıtlı; eklenmedi.')
    }
  }
  const cakisma = (liste: GelecekArac[]) =>
    // Aynı v2Id: önceki deneme yazmış, ikinci satır açılmaz.
    liste.some((x) => x.v2Id === v2Id) ? 'Bu kayıt zaten eklenmiş.'
      : liste.some((x) => ayniSasi(x, anahtar)) ? 'Bu şasi Gelecek Araçlar\'da zaten var; ikinci kayıt açılmadı.' : ''
  // Bilinen çakışma günlüğe hiç düşmesin.
  const bastan = cakisma(gelecekListesi(await depo.oku('gelecekData')))
  if (bastan) throw new Error(bastan)
  const gunluk: DegisiklikKaydi = {
    sasi: anahtar, t: simdi, kim, durum: 'basladi',
    degisen: [{ yol: GELECEK_GUNLUK_YOLU, eski: null, yeni: [satir.firma, satir.marka, satir.model].filter(Boolean).join(' ') }],
    gelecek: { islem: 'ekle', satir: satir as Record<string, unknown>, ...(isaret ? { isaret } : {}) },
  }
  await depo.guncelle({ [`v2Kayit/${kayitNo}`]: gunluk })
  if (isaret) await depo.guncelle({ [`gelecekSilinen/${anahtar}`]: null })
  let red = ''
  // Çakışma denetimi işlemin içinde: evrak ajanı veya başka cihaz araya girmiş olabilir.
  const yazildi = await depo.gelecekIslem((mevcut) => {
    const liste = gelecekListesi(mevcut)
    red = cakisma(liste)
    return red ? undefined : [satir, ...liste]
  }).catch(() => false)
  if (!yazildi) {
    await depo.guncelle({ ...(isaret ? { [`gelecekSilinen/${anahtar}`]: isaret } : {}), [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
    throw new Error(red || 'Kayıt yazılamadı; tekrar deneyin.')
  }
  await depo.guncelle({ _meta: { updatedAt: simdi, device: 'v2-web' }, [`v2Kayit/${kayitNo}/durum`]: 'tamam' })
}
