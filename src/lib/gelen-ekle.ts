/**
 * Doğrudan gelen araç ekleme. Alanlar ve yazılan yerler portaldaki saveDeclEntry ile aynıdır:
 * decl, firm/<firma>, firmNames, kıymet satırı ve 0 bakiyeli cari satırı.
 * Portaldan farkları: şasi zorunlu ve her yerde tekil, Drive klasörü açılmaz, satırlar listenin sonuna eklenir.
 */
import { sasiTemizle, tarihYaz } from './bicim'
import { cariFirmaUygun } from './cari-yaz'
import type { Depo, DegisiklikKaydi, Kim } from './duzenle'
import { ayniSasi, faturaOku, firmaCoz, firmaTemizle, gelecekListesi, imza } from './gelecek-ekle'
import { sonaEkle } from './gelecek-islem'

export const GELEN_GUNLUK_YOLU = 'gelenEkle'
export const TESLIM_SEKILLERI = ['CIF', 'EXW'] as const

export interface GelenGiris {
  firma: string
  marka: string
  model: string
  yil: string
  renk: string
  sasi: string
  /** Tarih alanının değeri: YYYY-AA-GG. */
  tarih: string
  teslim: string
  ozetBeyan: string
  beyanname: string
  /** IMEI; portal bu alanı `brut` adıyla saklar. */
  brut: string
  net: string
  fatura: string
  gonderici: string
  gtip: string
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const bosGelen = (bugun: Date): GelenGiris => ({
  firma: '', marka: '', model: '', yil: '', renk: '', sasi: '', tarih: iso(bugun), teslim: 'CIF',
  ozetBeyan: '', beyanname: '', brut: '', net: '', fatura: '', gonderici: '', gtip: '',
})

/** Denetim motorundaki kiloGecerli ile aynı sınır: en çok 50.000 kg, 7 ve daha uzun rakam dizisi kilo değildir. */
function kiloGecerli(ham: string): boolean {
  const s = ham.trim()
  if (!s || s === '-') return true
  const m = s.match(/\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/)
  if (!m || /^\D*\d{7,}/.test(s)) return false
  let t = m[0].replace(/\s/g, '')
  const nokta = t.lastIndexOf('.'), virgul = t.lastIndexOf(',')
  if (nokta > -1 && virgul > -1) {
    const ondalik = nokta > virgul ? '.' : ','
    t = t.split(ondalik === '.' ? ',' : '.').join('').replace(ondalik, '.')
  } else if (nokta > -1 || virgul > -1) {
    const p = t.split(nokta > -1 ? '.' : ',')
    t = p.length > 2 || (p.length === 2 && p[1].length === 3 && p[0].length <= 3) ? p.join('') : p.join('.')
  }
  const n = Number(t)
  return n > 0 && n <= 50000
}

/** Portaldaki kutunun yazımı: binlik nokta, ondalık virgül. Boşsa boş. */
function faturaYaz(ham: string): string {
  const s = ham.trim()
  if (!s) return ''
  const [tam, ondalik] = /^\d+\.\d{1,2}$/.test(s) ? s.split('.') : s.replace(/\./g, '').split(',')
  return tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (ondalik === undefined ? '' : `,${ondalik}`)
}

export function gelenHatasi(g: GelenGiris): string | null {
  if (!firmaTemizle(g.firma) || !g.tarih) return 'Firma ve geliş tarihi zorunlu.'
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(g.tarih)) return 'Geliş tarihi geçersiz.'
  if (sasiTemizle(g.sasi).length < 6) return 'Şasi numarası zorunlu (en az 6 karakter).'
  if (faturaOku(g.fatura) === null) return 'Fatura tutarı anlaşılamadı. Örnek: 45.000,50'
  if (!kiloGecerli(g.net)) return `Net ağırlık "${g.net}" geçersiz: en çok 50.000 kg ve 6 hane olabilir. IMEI numarasını IMEI alanına yazın.`
  if (Object.values(g).some((x) => x.length > 1000)) return 'Bir alan çok uzun.'
  return null
}

/** Portal gibi: boşsa kaydı engellemez, onay ister. */
export const bosOnemliAlanlar = (g: GelenGiris): string[] =>
  ([['gonderici', 'Gönderici / İhracatçı'], ['gtip', 'GTİP Kodu'], ['ozetBeyan', 'Özet Beyan No'], ['brut', 'IMEI Numarası'], ['fatura', 'Fatura Tutarı']] as const)
    .filter(([k]) => !g[k].trim()).map(([, ad]) => ad)

export function gelenKayit(g: GelenGiris, firmalar: string[] = []): Record<string, string> {
  const hata = gelenHatasi(g)
  if (hata) throw new Error(hata)
  const t = (s: string) => s.trim()
  const buyuk = (s: string) => s.trim().toUpperCase()
  // `evrakler: {}` yazılmaz: Firebase boş nesneyi saklamaz, geri alma kaydı tanıyamaz.
  return {
    firma: firmaCoz(g.firma, firmalar).ad, marka: buyuk(g.marka), model: buyuk(g.model), yil: t(g.yil), renk: buyuk(g.renk),
    sasi: buyuk(g.sasi), tarih: g.tarih.split('-').reverse().join('.'), ekSure: '', antTarih: '', beynmCif: '', kiymVv: '', kiymGt: '',
    kiymetYaziNo1: '', kiymetYaziNo2: '', tekitTarih: '', yakitTahrikManuel: '', kiymetGelenCevap: '', kapanisTarih: '',
    evrak: 'Açık', teslim: g.teslim, beyanname: t(g.beyanname), ozetBeyan: t(g.ozetBeyan), fatura: faturaYaz(g.fatura), kiymet: '',
    evrakLink: '', gonderici: t(g.gonderici), gtip: t(g.gtip), brut: t(g.brut), net: t(g.net),
  }
}

const satirlari = (ham: unknown) => gelecekListesi(ham) as unknown as Record<string, unknown>[]
const sasiVar = (ham: unknown, anahtar: string) => satirlari(ham).some((x) => ayniSasi(x, anahtar))

/** Şasi Gelecek'ten silinmiş: kullanıcı onaylarsa eklenir, silinme işareti yerinde kalır. */
export class SilinmisGelen extends Error {
  constructor() {
    super('Bu şasi daha önce Gelecek Araçlar\'dan silinmiş. Yine de eklemek için onaylayın.')
  }
}

async function sasiSerbest(depo: Depo, anahtar: string) {
  if (sasiVar(await depo.oku('decl'), anahtar)) throw new Error('Bu şasi Gelen Araçlar\'da zaten kayıtlı.')
  const arsiv = Object.entries((await depo.oku('firm') ?? {}) as Record<string, unknown>).find(([, liste]) => sasiVar(liste, anahtar))
  if (arsiv) throw new Error(`Bu şasi ${arsiv[0]} firma arşivinde zaten var.`)
  if (sasiVar(await depo.oku('gelecekData'), anahtar)) {
    throw new Error('Bu şasi Gelecek Araçlar\'da kayıtlı. Oradan "Gelen Araçlar\'a aktar" ile alın.')
  }
}

export async function gelenEkle(depo: Depo, giris: GelenGiris, { kim, simdi, kayitNo }: Kim, silineniOnayla = false) {
  // Harf farkı olan yazım ikinci bir firma açmasın.
  const adlar = Object.values((await depo.oku('firmNames') ?? {}) as Record<string, string>).filter(Boolean)
  const satir = gelenKayit(giris, [...adlar, ...Object.keys((await depo.oku('firm') ?? {}) as object)])
  const firma = satir.firma
  const anahtar = sasiTemizle(satir.sasi)
  if (!cariFirmaUygun(firma)) throw new Error(`"${firma}" firma adıyla yazılamıyor; portaldan ekleyin.`)
  if (!silineniOnayla && await depo.oku(`gelecekSilinen/${anahtar}`)) throw new SilinmisGelen()
  await sasiSerbest(depo, anahtar)

  const ham = (await depo.oku(`cariData/${firma}`) ?? []) as unknown
  const cari = satirlari(ham).some((c) => c.sasi === satir.sasi) ? null : {
    tarih: tarihYaz(new Date(simdi)), aciklama: `${satir.marka} ${satir.model}`.trim(), sasi: satir.sasi,
    gumrukBedeli: 0, tseBedeli: 0, tur: 'alacak', isCikti: false, odendi: false, v2Id: `v2-${kayitNo}`,
  }
  const kiymet = sasiVar(await depo.oku('kiymet'), anahtar) ? null : {
    marka: satir.marka, model: satir.model, sasi: satir.sasi, tarih: satir.tarih, yil: satir.yil, renk: satir.renk,
    fatura: satir.fatura, kiymet: '', durum: 'Açık',
  }
  const yeniFirma = !adlar.includes(firma)
  const gunluk: DegisiklikKaydi = {
    sasi: anahtar, t: simdi, kim, durum: 'basladi',
    degisen: [{ yol: GELEN_GUNLUK_YOLU, eski: null, yeni: [firma, satir.marka, satir.model].filter(Boolean).join(' ') }],
    gelen: { satir, yeniFirma, ...(cari ? { cari } : {}), ...(kiymet ? { kiymet } : {}) },
  }
  await depo.guncelle({ [`v2Kayit/${kayitNo}`]: gunluk })
  const varMi = (x: unknown) => sasiVar(x, anahtar)
  if (!(await sonaEkle(depo, 'decl', satir, varMi))) {
    await depo.guncelle({ [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
    throw new Error('Gelen Araçlar\'a yazılamadı; hiçbir şey değişmedi.')
  }
  // Bundan sonrası yarıda kalırsa araç kaybolmaz; günlükte "eksik" görünür.
  let eksik = !(await sonaEkle(depo, `firm/${firma}`, satir, varMi))
  const adVar = (x: unknown) => Object.values((x ?? {}) as object).includes(firma)
  if (!adVar(await depo.oku('firmNames'))) eksik = !(await sonaEkle(depo, 'firmNames', firma, adVar)) || eksik
  if (kiymet) {
    eksik = !(await depo.kiymetIslem((m) => (m === null || m === undefined ? null : Array.isArray(m) && !varMi(m) ? [...m, kiymet] : undefined))
      .catch(() => false)) || eksik
  }
  if (cari) {
    eksik = !(await depo.listeIslem(`cariData/${firma}`, (m) => {
      const liste = (m ?? []) as unknown[]
      return Array.isArray(liste) && !satirlari(liste).some((c) => c.sasi === satir.sasi) ? [cari, ...liste] : undefined
    }).catch(() => false)) || eksik
  }
  await depo.guncelle({ _meta: { updatedAt: simdi, device: 'v2-web' }, [`v2Kayit/${kayitNo}/durum`]: eksik ? 'eksik' : 'tamam' })
  if (eksik) throw new Error('Araç Gelen Araçlar\'a yazıldı ama işlem tamamlanamadı. Firma kartını, kıymet ve cari satırını kontrol edin.')
}

/** Koruma: listeden TAM BİR kayıt çıkar; kalanlar birebir ve aynı sırada durur. */
export function cikarmaFarkiUygun(mevcut: unknown, yeni: unknown): boolean {
  if (!Array.isArray(yeni)) return false
  const a = satirlari(mevcut).map(imza)
  const b = yeni.map(imza)
  if (b.length !== a.length - 1) return false
  let i = 0
  while (i < b.length && a[i] === b[i]) i++
  return b.slice(i).every((x, j) => x === a[i + 1 + j])
}

const esi = (liste: Record<string, unknown>[], aranan: Record<string, unknown>) => {
  const iz = imza(aranan)
  return liste.findIndex((x) => imza(x) === iz)
}

/** Eklenen satırların hepsini kaldırır; biri bile sonradan değiştiyse hiçbir şey yazmaz. */
export async function gelenGeriAl(depo: Depo, id: string, { kim, simdi, kayitNo }: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  const iz = k?.gelen
  if (!k || !iz || k.geriAlinan) throw new Error('Kayıt bulunamadı.')
  const { satir } = iz
  const anahtar = sasiTemizle(String(satir.sasi))
  const firma = String(satir.firma)
  // decl en son: yarıda kalırsa araç görünür kalır ve geri alma tekrar denenebilir.
  const yollar: [string, Record<string, unknown> | undefined][] = [
    ['kiymet', iz.kiymet], [`cariData/${firma}`, iz.cari], [`firm/${firma}`, satir], ['decl', satir],
  ]
  const cikacak: [string, Record<string, unknown>][] = []
  for (const [yol, beklenen] of yollar) {
    if (!beklenen) continue
    const ayni = satirlari(await depo.oku(yol)).filter((x) => sasiTemizle(String(x.sasi ?? '')) === anahtar)
    // Yarıda kalmış eklemede satır hiç yazılmamış olabilir.
    if (!ayni.length && yol !== 'decl') continue
    if (ayni.length !== 1 || imza(ayni[0]) !== imza(beklenen)) {
      throw new Error('Kayıt sonradan değişmiş veya silinmiş; geri alınmadı.')
    }
    cikacak.push([yol, beklenen])
  }
  if (!cikacak.some(([yol]) => yol === 'decl')) throw new Error('Araç Gelen Araçlar\'da yok; geri alınmadı.')
  await depo.guncelle({
    [`v2Kayit/${kayitNo}`]: {
      sasi: k.sasi, t: simdi, kim, durum: 'basladi', geriAlinan: id, gelen: iz,
      degisen: [{ yol: GELEN_GUNLUK_YOLU, eski: String(k.degisen[0]?.yeni ?? ''), yeni: null }],
    } satisfies DegisiklikKaydi,
  })
  let cikan = 0
  for (const [yol, beklenen] of cikacak) {
    const cikar = (mevcut: unknown) => {
      // Boş önbellek: sunucuda veri varsa reddedilip gerçek listeyle yeniden çağrılır.
      if (mevcut === null || mevcut === undefined) return null
      const liste = satirlari(mevcut)
      const i = esi(liste, beklenen)
      return i < 0 ? undefined : liste.filter((_, j) => j !== i)
    }
    const yazildi = await (yol === 'kiymet' ? depo.kiymetIslem(cikar)
      : yol.startsWith('cariData/') ? depo.listeIslem(yol, cikar)
      : depo.cikarIslem(yol, cikar)).catch(() => false)
    if (!yazildi) {
      await depo.guncelle({ [`v2Kayit/${kayitNo}/durum`]: cikan ? 'eksik' : 'iptal', ...(cikan ? { _meta: { updatedAt: simdi, device: 'v2-web' } } : {}) })
      throw new Error(cikan
        ? 'Geri alma yarıda kaldı; bazı satırlar çıkarıldı. Aynı kayıtta tekrar "Geri al" deyin.'
        : 'Liste bu arada değişmiş; hiçbir şey yazılmadı.')
    }
    cikan++
  }
  await depo.guncelle({ _meta: { updatedAt: simdi, device: 'v2-web' }, [`v2Kayit/${kayitNo}/durum`]: 'tamam' })
}
