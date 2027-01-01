/**
 * Gelecek araç ekleme ve geri alma. Alanlar ve yazım biçimi portaldaki saveGelecekEntry ile aynıdır;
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
const imza = (x: unknown): string =>
  x && typeof x === 'object'
    ? `{${Object.keys(x).sort().map((k) => `${k}:${imza((x as Record<string, unknown>)[k])}`).join(',')}}`
    : JSON.stringify(x) ?? ''

/** Yalnız başa tek v2 kaydı eklemek ya da tek v2 kaydını çıkarmak serbest; diğerleri birebir kalır. */
export function gelecekFarkiUygun(mevcut: unknown, yeni: unknown): boolean {
  if (!Array.isArray(yeni)) return false
  const eski = gelecekListesi(mevcut)
  const ayni = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => imza(x) === imza(b[i]))
  if (yeni.length === eski.length + 1) return !!yeni[0]?.v2Id && ayni(eski, yeni.slice(1))
  const i = eski.findIndex((x, j) => imza(x) !== imza(yeni[j]))
  return yeni.length === eski.length - 1 && i >= 0 && !!eski[i].v2Id && ayni(eski.filter((_, j) => j !== i), yeni)
}

const ayniSasi = (x: unknown, anahtar: string) =>
  !!anahtar && sasiTemizle(String((x as { sasi?: unknown } | null)?.sasi ?? '')) === anahtar

export async function gelecekEkle(depo: Depo, giris: GelecekGiris, v2Id: string, { kim, simdi, kayitNo }: Kim, firmalar: string[] = []) {
  const satir = kayitKur(giris, v2Id, new Date(simdi), firmalar)
  const anahtar = sasiTemizle(String(satir.sasi))
  if (anahtar) {
    if (await depo.oku(`gelecekSilinen/${anahtar}`)) {
      throw new Error('Bu şasi daha önce Gelecek Araçlar\'dan silinmiş. Yeniden eklemek için mevcut portalı kullanın.')
    }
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
    gelecek: { satir: satir as Record<string, unknown> },
  }
  await depo.guncelle({ [`v2Kayit/${kayitNo}`]: gunluk })
  let red = ''
  // Çakışma denetimi işlemin içinde: evrak ajanı veya başka cihaz araya girmiş olabilir.
  const yazildi = await depo.gelecekIslem((mevcut) => {
    const liste = gelecekListesi(mevcut)
    red = cakisma(liste)
    return red ? undefined : [satir, ...liste]
  })
  if (!yazildi) {
    await depo.guncelle({ [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
    throw new Error(red || 'Kayıt yazılamadı; tekrar deneyin.')
  }
  await depo.guncelle({ _meta: { updatedAt: simdi, device: 'v2-web' }, [`v2Kayit/${kayitNo}/durum`]: 'tamam' })
}

/** Eklenen kaydı çıkarır; kayıt sonradan değişmiş ya da taşınmışsa vazgeçer. */
export async function gelecekGeriAl(depo: Depo, id: string, { kim, simdi, kayitNo }: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  const satir = k?.gelecek?.satir
  if (!k || !satir || k.geriAlinan) throw new Error('Kayıt bulunamadı.')
  await depo.guncelle({
    [`v2Kayit/${kayitNo}`]: {
      sasi: k.sasi, t: simdi, kim, durum: 'basladi', geriAlinan: id, gelecek: { satir },
      degisen: k.degisen.map((d) => ({ yol: d.yol, eski: d.yeni ?? null, yeni: null })),
    } satisfies DegisiklikKaydi,
  })
  const yazildi = await depo.gelecekIslem((mevcut) => {
    // Boş önbellek: sunucuda veri varsa reddedilip gerçek listeyle yeniden çağrılır.
    if (mevcut === null || mevcut === undefined) return null
    const liste = gelecekListesi(mevcut)
    const i = liste.findIndex((x) => x.v2Id === satir.v2Id)
    return i >= 0 && imza(liste[i]) === imza(satir) ? liste.filter((_, j) => j !== i) : undefined
  })
  if (!yazildi) {
    await depo.guncelle({ [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
    throw new Error('Kayıt sonradan değişmiş, aktarılmış veya silinmiş; geri alınmadı. Portaldan kontrol edin.')
  }
  await depo.guncelle({ _meta: { updatedAt: simdi, device: 'v2-web' }, [`v2Kayit/${kayitNo}/durum`]: 'tamam' })
}
