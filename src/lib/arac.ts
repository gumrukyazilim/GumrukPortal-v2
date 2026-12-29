import { acikTarife, ardiyeTutari, kademeBul, type Kademe, type Tarifeler } from './ardiye'
import { gunEkle, gunFarki, tarihOku, tarihYaz } from './bicim'
import type { Arac, Transfer } from './tipler'

export type TseDurum = 0 | 1 | 2
export const TSE_ETIKET: Record<TseDurum, string> = {
  0: 'Başlamadı',
  1: 'Başvuru yapıldı',
  2: 'Tamam',
}

export interface AracSatiri {
  id: string
  arac: Arac
  acik: boolean
  kiymette: boolean
  kiymetSuresi: KiymetSuresi | null
  sureAlinmayan: boolean
  yaklasanTescil: boolean
  tse: TseDurum
  gelis: Date | null
  /** Geliş günü dahil. Kapalı veya geliş tarihi olmayan araçta null. */
  gecenGun: number | null
  kalanGun: number | 'Süresiz' | null
  ilkSureSonu: string
  sonTarih: string
  sonGun: string
  ardiye: number | null
  kademe: Kademe
  /** Mahkemelik / ihtilaflı işaretli; kritik ardiye takibine girmez. */
  ihtilafli: boolean
  /** Kapalı araçta her zaman boş. */
  eksikler: EksikEvrakBilgisi[]
}

export interface KiymetSuresi {
  /** Dönüş veriliş tarihinden önce girilmişse eksi olur. */
  gun: number
  dondu: boolean
}

export interface EksikEvrakBilgisi {
  tip: string
  ad: string
  /** Tablo rozetindeki kısa ad. */
  kisa: string
  /** Başvurusu yapılmış, sonucu bekleniyor (TSE = 1). */
  suruyor: boolean
}

const kucuk = (s: unknown) => String(s ?? '').trim().toLocaleLowerCase('tr')

export function kapaliMi(d: Arac): boolean {
  return ['kapalı', 'kapali', 'true', '1'].includes(kucuk(d.evrak))
}

export function tseDurumu(d: Arac): TseDurum {
  const v = d.evrakler?.TSE
  if (v === true) return 2
  const n = parseInt(String(v || 0), 10) || 0
  return n >= 2 ? 2 : n === 1 ? 1 : 0
}

type Sureler = Pick<AracSatiri, 'gecenGun' | 'kalanGun' | 'ilkSureSonu' | 'sonTarih' | 'sonGun' | 'ardiye' | 'kademe'>

/** Mevcut portaldaki calculateVehicleMetrics ile aynı kurallar. */
export function sureHesapla(d: Arac, tarifeler: Tarifeler, bugun: Date): Sureler {
  const bos: Sureler = {
    gecenGun: null, kalanGun: null, ilkSureSonu: '', sonTarih: '', sonGun: '', ardiye: null, kademe: 0,
  }
  const gelis = tarihOku(d.tarih)
  if (!gelis || kapaliMi(d)) return bos

  const ekSure = tarihOku(d.ekSure)
  const antrepo = tarihOku(d.antTarih)
  const tescil = tarihOku(d.beynmCif)
  const kiymetVerilis = tarihOku(d.kiymVv)
  const kiymetGelis = tarihOku(d.kiymGt)

  const ilkSon = gunEkle(gelis, 20)
  let son: Date | null = null
  let sonTarih = ''
  if (tescil) son = gunEkle(tescil, 29)
  else if (antrepo) sonTarih = 'Süresiz'
  else if (ekSure) son = gunEkle(ekSure > ilkSon ? ekSure : ilkSon, 29)
  else son = ilkSon
  if (son) sonTarih = tarihYaz(son)

  // Kıymet dönüşü beklenirken süre durur; dönünce geçen süre kadar uzar.
  let etkinSon = son
  let sonGun = sonTarih
  if (kiymetVerilis && !kiymetGelis) {
    sonGun = `Kıymette · ${Math.max(0, gunFarki(bugun, kiymetVerilis))} gün`
  } else if (kiymetVerilis && kiymetGelis && son) {
    etkinSon = gunEkle(son, gunFarki(kiymetGelis, kiymetVerilis))
    sonGun = tarihYaz(etkinSon)
  } else if (!son) {
    sonGun = 'Süresiz'
  }

  const gecenGun = Math.max(0, gunFarki(bugun, gelis) + 1)
  return {
    gecenGun,
    kalanGun: etkinSon ? Math.max(0, gunFarki(etkinSon, bugun)) : 'Süresiz',
    ilkSureSonu: tarihYaz(ilkSon),
    sonTarih,
    sonGun,
    ardiye: ardiyeTutari(gecenGun, acikTarife(tarifeler, bugun.getFullYear())),
    kademe: kademeBul(gecenGun),
  }
}

/** Model yılının ertesi yılı 30 Nisan sınırına 60 gün veya daha az kalmış, beyannamesiz araç. */
function yaklasanTescilMi(d: Arac, bugun: Date): boolean {
  if (String(d.beyanname ?? '').trim()) return false
  const yil = parseInt(String(d.yil ?? ''), 10)
  if (Number.isNaN(yil) || yil < 2020) return false
  return gunFarki(new Date(yil + 1, 3, 30), bugun) <= 60
}

/** Dönmeyen araçta bugüne kadar geçen gün, dönen araçta (kapansa da) kaç günde döndüğü. */
function kiymetSuresiBul(d: Arac, acik: boolean, bugun: Date): KiymetSuresi | null {
  const verilis = tarihOku(d.kiymVv)
  if (!verilis) return null
  const gelis = tarihOku(d.kiymGt)
  if (gelis) return { gun: gunFarki(gelis, verilis), dondu: true }
  return acik ? { gun: Math.max(0, gunFarki(bugun, verilis)), dondu: false } : null
}

export function satirYap(d: Arac, sira: number, tarifeler: Tarifeler, bugun: Date): AracSatiri {
  const acik = !kapaliMi(d)
  return {
    id: `${d.sasi || 'sasisiz'}-${sira}`,
    arac: d,
    ihtilafli: false,
    acik,
    kiymette: acik && !!d.kiymVv && !d.kiymGt,
    kiymetSuresi: kiymetSuresiBul(d, acik, bugun),
    sureAlinmayan: acik && !d.ekSure && !d.antTarih,
    yaklasanTescil: acik && yaklasanTescilMi(d, bugun),
    tse: tseDurumu(d),
    gelis: tarihOku(d.tarih),
    ...sureHesapla(d, tarifeler, bugun),
    eksikler: acik ? eksikEvraklar(d) : [],
  }
}

export type Filtre =
  | 'tumu' | 'acik' | 'tse' | 'kritik' | 'ihtilafli' | 'kapali' | 'kiymette' | 'sureAlinmayan' | 'yaklasanTescil'

export const FILTRELER: { deger: Filtre; etiket: string; kosul: (s: AracSatiri) => boolean }[] = [
  { deger: 'tumu', etiket: 'Tüm araçlar', kosul: () => true },
  { deger: 'acik', etiket: 'Antrepodaki araçlar', kosul: (s) => s.acik },
  { deger: 'tse', etiket: 'TSE bekleyen', kosul: (s) => s.acik && s.tse !== 2 },
  { deger: 'kritik', etiket: 'Kritik ardiye (20+ gün)', kosul: (s) => s.kademe >= 2 && !s.ihtilafli },
  { deger: 'ihtilafli', etiket: 'İhtilaflı / mahkemelik', kosul: (s) => s.ihtilafli },
  { deger: 'kiymette', etiket: 'Kıymette bekleyen', kosul: (s) => s.kiymette },
  { deger: 'sureAlinmayan', etiket: 'Süresi alınmayan', kosul: (s) => s.sureAlinmayan },
  { deger: 'yaklasanTescil', etiket: 'Yaklaşan tescil (60 gün)', kosul: (s) => s.yaklasanTescil },
  { deger: 'kapali', etiket: 'Tamamlanan', kosul: (s) => !s.acik },
]

/** Açılışta ve "Temizle" sonrasında gösterilen araçlar. */
export const VARSAYILAN_FILTRE: Filtre = 'acik'

export const filtreKosulu = (f: Filtre) => FILTRELER.find((x) => x.deger === f)!.kosul

// --- Transferler: portaldaki bkTransferTekil ---

const transferNo = (id: unknown) => String(id || '').replace(/\s/g, '').replace(/\/\d{1,3}$/, '')

/** Aynı transferi bir kez sayar; bozuk Belge ID ve yalnız banka bilgisi taşıyan satırlar listelenmez. */
export function transferleriBul(d: Arac): Transfer[] {
  const tekil = new Map<string, Transfer>()
  for (const t of Array.isArray(d.transferler) ? d.transferler : []) {
    if (!t || !(t.belgeId || t.eftKodu || t.bankaAdi || t.tutar || t.not)) continue
    const no = transferNo(t.belgeId)
    if (/^\d{15,}$/.test(no) && !/^\d{2}000000\d{15}$/.test(no)) continue
    const anahtar = no || [t.eftKodu, t.subeKodu, t.bankaAdi, t.tutar, t.tarih, t.not].join('|')
    const eski = tekil.get(anahtar)
    const dolular = Object.fromEntries(Object.entries(t).filter(([, v]) => v !== '' && v != null && v !== false))
    const yeni: Transfer = eski ? { ...eski, ...dolular } : { ...t }
    if (eski?.belgeId?.includes('/')) yeni.belgeId = eski.belgeId
    tekil.set(anahtar, yeni)
  }
  const liste = [...tekil.values()]
  const gercek = liste.filter((t) => t.belgeId || t.tutar || t.tarih)
  return gercek.length ? gercek : liste
}

// --- Evrak rozetleri: portaldaki getVehicleOrigin, REGION_BADGES ve bkAnaTabloRozetTamam ---

const UK_MARKALAR = ['LAND ROVER', 'RANGE ROVER', 'BENTLEY', 'ASTON MARTIN', 'JAGUAR', 'ROLLS ROYCE', 'MINI']

function bolge(d: Arac): 'UK' | 'USA' | 'ASIA' | 'EU' {
  const s = String(d.sasi ?? '').toUpperCase().trim()
  const m = String(d.marka ?? '').toUpperCase().trim()
  if (UK_MARKALAR.some((x) => m.includes(x)) || /^S[A-M]/.test(s)) return 'UK'
  if (/^[1-5]/.test(s)) return 'USA'
  if (/^[JKL]/.test(s)) return 'ASIA'
  return 'EU'
}

const BOLGE_EVRAK = {
  UK: ['COO', 'EORI', 'COC', 'ONAY', 'IMEI', 'T_ID'],
  USA: ['ATR', 'COO', 'ART44', 'ONAY', 'IMEI', 'T_ID'],
  ASIA: ['COO', 'COC', 'ART44', 'ONAY', 'IMEI', 'T_ID'],
  EU: ['ATR', 'COC', 'ONAY', 'IMEI', 'T_ID'],
}

const EVRAK_AD: Record<string, string> = {
  ATR: 'A.TR', COO: 'Menşe', COC: 'CoC', ONAY: 'Onay', ART44: 'Art. 44', IMEI: 'IMEI',
  EORI: 'EORI', T_ID: 'Transfer ID', N_FATURA: 'Navlun faturası',
}

const dolu = (v: unknown) => {
  const s = String(v ?? '').trim()
  return !!s && !/^[-–—]+$/.test(s)
}

function evrakTamam(d: Arac, tip: string): boolean {
  const v = d.evrakler?.[tip]
  if (v === false) return false
  if (tip === 'T_ID') {
    const transferVar = (Array.isArray(d.transferler) ? d.transferler : []).some(
      (t) =>
        t && ((dolu(t.belgeId) && /\d{4,}/.test(String(t.belgeId).replace(/\s+/g, ''))) ||
          /\b\d{6,}\b/.test(String(t.not ?? ''))),
    )
    return transferVar || (v === true && d.evraklerManuel?.T_ID === true)
  }
  if (v === true) return true
  if (tip === 'N_FATURA') return dolu(d.navlunFaturaNo) || parseFloat(String(d.navlunTutar ?? '').replace(',', '.')) > 0
  if (tip === 'ATR') return dolu(d.atrNo)
  if (tip === 'IMEI') return dolu(d.btkYaziNo) || /^\d{15}$/.test(String(d.imei ?? '').trim())
  if (tip === 'COC')
    return dolu(d.cocText) || (dolu(d.tseSablon?.['tse-tipOnayNo']) && dolu(d.tseSablon?.['tse-motorGucu']))
  return false
}

export function evrakDurumlari(d: Arac): { tip: string; ad: string; tamam: boolean }[] {
  const tipler = [...BOLGE_EVRAK[bolge(d)]]
  if (String(d.teslim || d.teslimSekli || '').trim().toUpperCase() === 'EXW') tipler.push('N_FATURA')
  return tipler.map((tip) => ({ tip, ad: EVRAK_AD[tip], tamam: evrakTamam(d, tip) }))
}

const EVRAK_KISA: Record<string, string> = { T_ID: 'Transfer', N_FATURA: 'Navlun' }

/** Tamamlanmamış evraklar; TSE yalnızca 2 (tamam) olduğunda listeden düşer. */
export function eksikEvraklar(d: Arac): EksikEvrakBilgisi[] {
  const tse = tseDurumu(d)
  const liste: EksikEvrakBilgisi[] = evrakDurumlari(d)
    .filter((e) => !e.tamam)
    .map(({ tip, ad }) => ({ tip, ad, kisa: EVRAK_KISA[tip] ?? ad, suruyor: false }))
  if (tse !== 2) {
    liste.unshift({ tip: 'TSE', ad: `TSE (${TSE_ETIKET[tse].toLocaleLowerCase('tr')})`, kisa: 'TSE', suruyor: tse === 1 })
  }
  return liste
}
