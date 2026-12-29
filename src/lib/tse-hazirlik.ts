/**
 * Faz 3C: TSE başvurusu ve 4'lü paket için hazırlık. Hiçbir dış uca istek atmaz; onay yalnız
 * v2'nin kendi düğümüne (`v2TseHazirlik/<şasi>`) yazılır, araç kaydı değişmez.
 */
import { eksikEvraklar, kapaliMi, TSE_ETIKET, tseDurumu, type AracSatiri } from './arac'
import { tarihOku } from './bicim'
import { sasiAnahtari, type DegisiklikKaydi, type Depo, type Kim } from './duzenle'
import type { Arac } from './tipler'

export interface Kontrol {
  ad: string
  durum: 'tamam' | 'engel' | 'uyari'
  metin: string
}

export interface Hazirlik {
  t: number
  kim: string
  /** Onay anındaki alanlar; araç sonradan değişirse onay geçersiz sayılır. */
  ozet: string
  kayitNo: string
}

const VIN = /^[A-HJ-NPR-Z0-9]{17}$/
const OZET_BEYAN = /^[A-Z0-9]{8,30}$/
const DRIVE = /^https:\/\/(?:drive|docs)\.google\.com\//
const metin = (v: unknown) => String(v ?? '').trim()
export const driveAdresi = (v: unknown) => (DRIVE.test(metin(v)) ? metin(v) : '')

/** Portal gibi: kartta GTİP yoksa TSE şablonundaki. */
export const gtipOku = (d: Arac) => metin(d.gtip) || metin(d.tseSablon?.['tse-gtipNo'])

/** denetim-motoru.js `kgAyristir`: "3.130 kg", "2518,000" gibi yazımları okur. */
function kg(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  let t = String(v ?? '').replace(/[^\d.,\s]/g, '|').match(/\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/)?.[0].replace(/\s/g, '')
  if (!t) return null
  const nokta = t.lastIndexOf('.'), virgul = t.lastIndexOf(',')
  if (nokta > -1 && virgul > -1) {
    const ondalik = nokta > virgul ? '.' : ','
    t = t.split(ondalik === '.' ? ',' : '.').join('').replace(ondalik, '.')
  } else if (nokta > -1 || virgul > -1) {
    const p = t.split(nokta > -1 ? '.' : ',')
    t = p.length > 2 || (p[1].length === 3 && p[0].length <= 3) ? p.join('') : p.join('.')
  }
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** denetim-motoru.js `kiloGecerli`: IMEI, beyanname no gibi uzun sayılar kilo sayılmaz. */
export function kiloGecerli(v: unknown): boolean {
  const n = kg(v)
  return n !== null && n > 0 && n <= 50_000 && !/^\D*\d{7,}/.test(metin(v))
}

const gtipKurali = (gtip: string) => /^8703(21|22|23|24|31|32|33|40|50|60|70|80)/.test(gtip.replace(/\D/g, ''))

/** Portalın GTİP ↔ yakıt kuralı (denetim-motoru.js). Çelişki varsa açıklaması döner. */
export function gtipYakitCeliskisi(gtip: unknown, yakit: unknown): string {
  const g = metin(gtip).replace(/[^0-9]/g, '').slice(0, 6)
  if (g.length < 6 || !g.startsWith('8703')) return ''
  const a = g.slice(4)
  const beklenen = ['40', '50', '60', '70'].includes(a) ? 'HIBRIT' : a === '80' ? 'ELEKTRIK'
    : /^2[1-4]$/.test(a) ? 'BENZIN' : /^3[1-3]$/.test(a) ? 'DIZEL' : ''
  const s = metin(yakit).toLocaleUpperCase('tr').replace(/İ/g, 'I').trim()
  if (!beklenen || !s) return ''
  const aile = /HIBRIT|HYBRID|\+\s*ELEKTR/.test(s) ? 'HIBRIT' : /ELEKTR|ELECTRIC/.test(s) ? 'ELEKTRIK'
    : /DIZEL|DIESEL/.test(s) ? 'DIZEL' : /BENZIN|PETROL|GASOLINE/.test(s) ? 'BENZIN' : '?'
  return aile === beklenen ? '' : `GTİP ${g.slice(0, 4)}.${a} ile yakıt türü "${metin(yakit)}" çelişiyor.`
}

/** Daha önce başvurulduğunu gösteren izler. Boş olması başvurulmadığını kanıtlamaz. */
export function mukerrerIzleri(d: Arac): string[] {
  const tse = tseDurumu(d)
  return [
    tse > 0 && `TSE durumu: ${TSE_ETIKET[tse]}`,
    metin(d.tseBasvuruNo) && `Başvuru no: ${metin(d.tseBasvuruNo)}`,
    metin(d.tseBelgeNo) && `Belge no: ${metin(d.tseBelgeNo)}`,
    metin(d.tseOnayTarihi) && `Onay tarihi: ${metin(d.tseOnayTarihi)}`,
    !!d.tseBasvuruGonderildi && 'Portalda "başvuru gönderildi" işareti',
    !!driveAdresi(d.tseRaporPdfUrl) && 'TSE rapor PDF\'i üretilmiş',
    Object.values(d.evrakAjani ?? {}).some((x) => x?.tur === 'TSE_GIAI') && 'TSE GİAİ belgesi okunmuş',
  ].filter((x): x is string => !!x)
}

export function kontroller(d: Arac, ayniSasi: number): Kontrol[] {
  const sart = (ad: string, uygun: boolean, iyi: string, kotu: string, agirlik: 'engel' | 'uyari' = 'engel'): Kontrol =>
    ({ ad, durum: uygun ? 'tamam' : agirlik, metin: uygun ? iyi : kotu })
  const sasi = metin(d.sasi).toUpperCase()
  const ozet = metin(d.ozetBeyan).toUpperCase()
  const gtip = gtipOku(d)
  const yakit = metin(d.tseSablon?.['tse-yakitTuru'])
  const net = metin(d.net || d.netAgirlik)
  const celiski = gtipYakitCeliskisi(gtip, yakit)
  const eksik = eksikEvraklar(d).filter((e) => e.tip !== 'TSE').map((e) => e.ad)
  const gtipSatiri: Kontrol = celiski ? { ad: 'GTİP', durum: 'engel', metin: celiski }
    : gtipKurali(gtip) && !yakit ? { ad: 'GTİP', durum: 'uyari', metin: `${gtip} · yakıt türü yok, uyum doğrulanamadı.` }
      : sart('GTİP', !!gtip, gtip, 'GTİP yok.', 'uyari')
  return [
    sart('Araç durumu', !kapaliMi(d), 'Açık araç.', 'Araç kapalı (işlemi bitmiş); başvuru hazırlanmaz.'),
    sart('Şasi', VIN.test(sasi), sasi, sasi ? '17 haneli geçerli bir şasi değil.' : 'Şasi yok.'),
    sart('Tek kayıt', ayniSasi === 1, 'Bu şasiden bir kayıt var.', 'Aynı şasiden birden fazla kayıt var.'),
    sart('Firma', !!metin(d.firma), metin(d.firma), 'Firma yok.'),
    sart('Geliş tarihi', !!tarihOku(d.tarih), metin(d.tarih), 'Geliş tarihi yok veya okunamıyor.'),
    sart('Özet beyan', OZET_BEYAN.test(ozet), ozet, ozet ? 'Biçimi uygun değil (8–30 harf/rakam).' : 'Özet beyan no yok.'),
    sart('Drive klasörü', !!driveAdresi(d.evrakLink), 'Bağlantı var.', 'Kayıtta klasör bağlantısı yok.'),
    gtipSatiri,
    sart('Net ağırlık', kiloGecerli(net), net, net ? `"${net}" geçerli bir kilo değil.` : 'Net ağırlık yok.', 'uyari'),
    sart('Evrak rozetleri', !eksik.length, 'Eksik evrak yok.', `Eksik: ${eksik.join(', ')}`, 'uyari'),
  ]
}

export const hazirlikOzeti = (d: Arac) => JSON.stringify([
  d.sasi, d.firma, d.tarih, d.ozetBeyan, gtipOku(d), d.net || d.netAgirlik, d.evrakLink, d.tseSablon?.['tse-yakitTuru'],
].map(metin))

export const hazirlikDurumu = (d: Arac, k: Hazirlik | undefined): 'yok' | 'gecerli' | 'eskimis' =>
  !k ? 'yok' : k.ozet === hazirlikOzeti(d) && !mukerrerIzleri(d).length ? 'gecerli' : 'eskimis'

const gunlukSatiri = (sasi: string, onay: boolean, { kim, simdi }: Kim, geriAlinan?: string): DegisiklikKaydi => ({
  sasi, t: simdi, kim, durum: 'tamam', degisen: [{ yol: 'tseHazirlik', eski: !onay, yeni: onay }],
  ...(geriAlinan ? { geriAlinan } : {}),
})

/** Güncel araç kaydı üzerinde her şartı yeniden denetler; biri tutmazsa hiçbir şey yazılmaz. */
export async function hazirlikOnayla(depo: Depo, sasi: string, izYokOnayi: boolean, kim: Kim, gorulen: string) {
  const anahtar = sasiAnahtari(sasi)
  if (anahtar.length < 6) throw new Error('Şasi numarası olmayan araç hazırlanamaz.')
  const decl = Object.values((await depo.oku('decl') ?? {}) as Record<string, Arac | null>)
  const bulunan = decl.filter((a): a is Arac => !!a && sasiAnahtari(a.sasi) === anahtar)
  const arac = bulunan[0]
  if (!arac) throw new Error('Araç listede bulunamadı.')
  if (hazirlikOzeti(arac) !== gorulen) throw new Error('Kayıt bu arada değişmiş; hiçbir şey yazılmadı. Güncel değerleri görüp tekrar deneyin.')
  const izler = mukerrerIzleri(arac)
  if (izler.length) throw new Error(`Kilitli, başvuru izi var: ${izler.join(', ')}`)
  const engel = kontroller(arac, bulunan.length).filter((k) => k.durum === 'engel')
  if (engel.length) throw new Error(`Eksik bilgi: ${engel.map((k) => k.ad).join(', ')}`)
  if (!izYokOnayi) throw new Error('Daha önce başvurulmadığını doğrulamadan onaylanamaz.')
  const onceki = await depo.oku(`v2TseHazirlik/${anahtar}`) as Hazirlik | null
  const ozet = hazirlikOzeti(arac)
  if (onceki?.ozet === ozet) throw new Error(`Bu araç zaten hazırlanmış (${onceki.kim}).`)
  await depo.guncelle({
    [`v2TseHazirlik/${anahtar}`]: { t: kim.simdi, kim: kim.kim, ozet, kayitNo: kim.kayitNo } satisfies Hazirlik,
    [`v2Kayit/${kim.kayitNo}`]: gunlukSatiri(anahtar, true, kim),
  })
}

/** `beklenen` verilirse yalnız o onay kaldırılır (günlükteki "Geri al"). */
export async function hazirlikKaldir(depo: Depo, sasi: string, kim: Kim, beklenen?: string) {
  const anahtar = sasiAnahtari(sasi)
  const onceki = await depo.oku(`v2TseHazirlik/${anahtar}`) as Hazirlik | null
  if (!onceki) throw new Error('Kaldırılacak hazırlık onayı yok.')
  if (beklenen && onceki.kayitNo !== beklenen) throw new Error('Bu araçta daha yeni bir onay var; araç kartından kaldırın.')
  await depo.guncelle({
    [`v2TseHazirlik/${anahtar}`]: null,
    [`v2Kayit/${kim.kayitNo}`]: gunlukSatiri(anahtar, false, kim, onceki.kayitNo),
  })
}

export interface PaketSatiri {
  grup: 'Kaynak evrak' | "4'lü paket"
  ad: string
  /** `bilinmiyor`: kayıttan anlaşılamaz; klasörde olabilir. */
  durum: 'var' | 'yok' | 'bilinmiyor'
  url?: string
}

export function paketListesi(d: Arac): PaketSatiri[] {
  const okunan = new Set(Object.values(d.evrakAjani ?? {}).map((x) => String(x?.tur ?? '')))
  const cikti = (ad: string, ...urller: unknown[]): PaketSatiri => {
    const url = urller.map(driveAdresi).find(Boolean)
    return { grup: "4'lü paket", ad, durum: url ? 'var' : 'yok', ...(url ? { url } : {}) }
  }
  const kaynak = (ad: string, var_: boolean, url = ''): PaketSatiri =>
    ({ grup: 'Kaynak evrak', ad, durum: var_ ? 'var' : 'bilinmiyor', ...(url ? { url } : {}) })
  const coc = driveAdresi(d.cocTrUrl) || driveAdresi(d.cocUrl)
  const klasor = driveAdresi(d.evrakLink)
  return [
    { grup: 'Kaynak evrak', ad: 'Drive klasörü', durum: klasor ? 'var' : 'yok', ...(klasor ? { url: klasor } : {}) },
    kaynak('CoC', !!coc || okunan.has('COC') || !!d.evrakler?.COC, coc),
    kaynak('Ordino / CMR / T1', ['ORDINO', 'CMR', 'T1_TRANSIT'].some((t) => okunan.has(t))),
    cikti('APM şablonu', d.tsePaket?.apmUrl),
    cikti('TSE tutanağı', d.tsePaket?.tutanakUrl),
    cikti('ULM raporu', d.tsePaket?.ulmUrl, d.ulmPdfUrl),
    cikti('Egzoz belgesi', d.tsePaket?.egzozUrl, d.tseEgzozPdfUrl),
  ]
}

const DURUM_YAZISI = { var: 'bağlantı/kayıt var', yok: 'kayıtta yok', bilinmiyor: 'kayıttan doğrulanamıyor' }
export const paketDurumu = (p: PaketSatiri) => DURUM_YAZISI[p.durum]

export const paketOzeti = (d: Arac) => [
  `${metin(d.marka)} ${metin(d.model)} · ${metin(d.sasi)}`,
  `Firma: ${metin(d.firma)}`,
  ...paketListesi(d).map((p) => `- ${p.ad}: ${paketDurumu(p)}`),
].join('\n')

export const sasiSayisi = (satirlar: AracSatiri[], sasi: unknown) =>
  satirlar.filter((s) => sasiAnahtari(s.arac.sasi) === sasiAnahtari(sasi)).length

/** Dışa aktarma tablosu: ekrandaki (süzülmüş) araçlar. */
export function hazirlikTablosu(satirlar: AracSatiri[], tum: AracSatiri[], hazirliklar: Record<string, Hazirlik>) {
  const basliklar = [
    'Şasi', 'Firma', 'Marka', 'Model', 'Geliş', 'Özet beyan', 'GTİP', 'Net ağırlık', 'TSE durumu',
    'Başvuru izi', 'Engel', 'Uyarı', 'Hazırlık onayı', 'Drive klasörü',
  ]
  const ONAY = { yok: '', gecerli: 'Onaylı', eskimis: 'Eskimiş' }
  return {
    basliklar,
    satirlar: satirlar.map(({ arac: d }) => {
      const k = kontroller(d, sasiSayisi(tum, d.sasi))
      const adlar = (durum: Kontrol['durum']) => k.filter((x) => x.durum === durum).map((x) => x.ad).join(', ')
      return [
        d.sasi, d.firma, d.marka, d.model, d.tarih, d.ozetBeyan, gtipOku(d), d.net || d.netAgirlik, TSE_ETIKET[tseDurumu(d)],
        mukerrerIzleri(d).join(' | '), adlar('engel'), adlar('uyari'),
        ONAY[hazirlikDurumu(d, hazirliklar[sasiAnahtari(d.sasi)])], driveAdresi(d.evrakLink),
      ].map(metin)
    }),
  }
}
