import type { Arac } from './tipler'

// Portaldaki MENSE_FABRIKA, bkVinUlke, bkMenseUlke ve getAracYakitTuru ile aynı kurallar.
// Portalda değişirse `npm run karsilastir` farkı gösterir.

type Fabrika = [ulke: string, fabrika: string, modeller: string]
interface MenseKaydi {
  marka: string
  wmi: string[]
  tumu?: Fabrika
  kodlar?: Record<string, Fabrika>
}

export const MENSE_FABRIKA: MenseKaydi[] = [
  { marka: 'PORSCHE', wmi: ['WP0', 'WP1'], kodlar: {
    'D': ['SLOVAKYA', 'Bratislava', 'CAYENNE'],
    'L': ['ALMANYA', 'Leipzig', 'PANAMERA|MACAN'],
    'S': ['ALMANYA', 'Stuttgart-Zuffenhausen', '911|TAYCAN'],
    'K': ['ALMANYA', 'Osnabrück', '718|BOXSTER|CAYMAN'],
  } },
  { marka: 'LAND ROVER', wmi: ['SAL'], kodlar: {
    '2': ['SLOVAKYA', 'Nitra', 'DEFENDER|DISCOVERY'],
    'A': ['İNGİLTERE', 'Solihull', 'RANGE ROVER|VELAR'],
    'H': ['İNGİLTERE', 'Halewood', 'EVOQUE|DISCOVERY SPORT'],
    'G': ['AVUSTURYA', 'Graz (Magna Steyr)', 'I-PACE|E-PACE'],
  } },
  { marka: 'AUDI', wmi: ['WAU', 'WA1', 'WUA'], kodlar: {
    '1': ['MACARİSTAN', 'Győr', 'Q3|TT'],
    '2': ['MEKSİKA', 'San José Chiapa', 'Q5'],
    'D': ['SLOVAKYA', 'Bratislava', 'Q7|Q8'],
    'A': ['ALMANYA', 'Ingolstadt', 'A3|A4|A5|Q6'],
    'N': ['ALMANYA', 'Neckarsulm', 'A6|A7|A8|E-TRON GT|R8'],
    'B': ['BELÇİKA', 'Brüksel', 'Q8 E-TRON|E-TRON'],
    'P': ['ALMANYA', 'Zwickau', 'Q4'],
  } },
  { marka: 'BMW', wmi: ['WBA', 'WBS'], kodlar: {
    'L': ['AMERİKA', 'Spartanburg', 'X3|X4|X5|X6|X7|XM'],
    'N': ['AMERİKA', 'Spartanburg', 'X3|X4|X5|X6|X7|XM'],
    'A': ['ALMANYA', 'Münih', ''],
    'C': ['ALMANYA', 'Dingolfing', ''],
    'F': ['ALMANYA', 'Dingolfing', ''],
    'K': ['ALMANYA', 'Regensburg', ''],
    'E': ['ALMANYA', 'Leipzig', ''],
  } },
  { marka: 'BMW', wmi: ['5UX', '5YM'], tumu: ['AMERİKA', 'Spartanburg', 'X3|X4|X5|X6|X7|XM'] },
  { marka: 'BMW', wmi: ['3MW'], tumu: ['MEKSİKA', 'San Luis Potosí', ''] },
  { marka: 'MERCEDES-BENZ', wmi: ['4JG', '55S'], tumu: ['AMERİKA', 'Tuscaloosa', 'GLE|GLS'] },
  { marka: 'MERCEDES-BENZ', wmi: ['WDB', 'WDC', 'WDD', 'W1K', 'W1N'], kodlar: {
    '1': ['AMERİKA', 'ABD', ''],
    '2': ['AMERİKA', 'ABD', ''],
    '3': ['AMERİKA', 'ABD', ''],
    '4': ['AMERİKA', 'Tuscaloosa', 'GLE|GLS'],
    'X': ['AVUSTURYA', 'Graz (Magna Steyr)', 'G '],
    'A': ['ALMANYA', 'Sindelfingen', ''],
    'R': ['ALMANYA', 'Rastatt', ''],
    'B': ['ALMANYA', 'Almanya', ''],
    'C': ['ALMANYA', 'Almanya', ''],
    'D': ['ALMANYA', 'Almanya', ''],
    'E': ['ALMANYA', 'Almanya', ''],
    'G': ['ALMANYA', 'Almanya', ''],
    'H': ['ALMANYA', 'Almanya', ''],
    'J': ['ALMANYA', 'Almanya', ''],
    'K': ['GÜNEY AFRİKA', 'East London', 'C-KLASSE|C '],
    'L': ['GÜNEY AFRİKA', 'East London', 'C-KLASSE|C '],
    'M': ['GÜNEY AFRİKA', 'East London', 'C-KLASSE|C '],
  } },
  { marka: 'VOLKSWAGEN', wmi: ['WVW', 'WVG'], kodlar: {
    'D': ['SLOVAKYA', 'Bratislava', 'TOUAREG'],
    'W': ['ALMANYA', 'Wolfsburg', ''],
    'E': ['ALMANYA', 'Emden', ''],
    'P': ['ALMANYA', 'Zwickau', ''],
  } },
  { marka: 'FERRARI', wmi: ['ZFF'], tumu: ['İTALYA', 'Maranello', ''] },
  { marka: 'LAMBORGHINI', wmi: ['ZHW'], tumu: ['İTALYA', 'Sant’Agata Bolognese', ''] },
]

const GUMRUK_KODU: Record<string, string> = {
  'ALMANYA': '004 — ALMANYA',
  'SLOVAKYA': '063 — SLOVAKYA',
  'İNGİLTERE': '006 — BİRLEŞİK KRALLIK',
  'AVUSTURYA': '038 — AVUSTURYA',
  'MEKSİKA': '412 — MEKSİKA',
  'MACARİSTAN': '064 — MACARİSTAN',
  'BELÇİKA': '017 — BELÇİKA',
  'AMERİKA': '400 — AMERİKA BİRLEŞİK DEVLETLERİ',
  'GÜNEY AFRİKA': '388 — GÜNEY AFRİKA CUMHURİYETİ',
  'İTALYA': '005 — İTALYA',
}

const WMI3: Record<string, string> = {
  TRU: '064 — MACARİSTAN', TSM: '064 — MACARİSTAN',
  TMB: '061 — ÇEK CUMHURİYETİ', TMA: '061 — ÇEK CUMHURİYETİ',
  U5Y: '063 — SLOVAKYA', U6Y: '063 — SLOVAKYA', UU1: '066 — ROMANYA',
}
const ILK_HANE: Record<string, string> = {
  J: '732 — JAPONYA', W: '004 — ALMANYA', L: '720 — ÇİN HALK CUMHURİYETİ', 6: '800 — AVUSTRALYA',
  1: '400 — AMERİKA BİRLEŞİK DEVLETLERİ', 4: '400 — AMERİKA BİRLEŞİK DEVLETLERİ',
  5: '400 — AMERİKA BİRLEŞİK DEVLETLERİ', 7: '400 — AMERİKA BİRLEŞİK DEVLETLERİ',
  2: '404 — KANADA', 3: '412 — MEKSİKA',
}
const ARALIK: [bas: string, son: string, ulke: string][] = [
  ['ZA', 'ZR', '005 — İTALYA'],
  ['ZX', 'ZZ', '091 — SLOVENYA'],
  ['SA', 'SM', '006 — BİRLEŞİK KRALLIK'],
  ['SN', 'ST', '004 — ALMANYA'],
  ['SU', 'SZ', '060 — POLONYA'],
  ['VA', 'VE', '038 — AVUSTURYA'],
  ['VF', 'VR', '001 — FRANSA'],
  ['VS', 'VW', '011 — İSPANYA'],
  ['TJ', 'TP', '061 — ÇEK CUMHURİYETİ'],
  ['TR', 'TV', '064 — MACARİSTAN'],
  ['TW', 'TZ', '010 — PORTEKİZ'],
  ['T1', 'T1', '010 — PORTEKİZ'],
  ['YA', 'YE', '017 — BELÇİKA'],
  ['YF', 'YK', '032 — FİNLANDİYA'],
  ['YS', 'YW', '030 — İSVEÇ'],
  ['KL', 'KR', '728 — GÜNEY KORE CUMHURİYETİ'],
  ['NL', 'NR', '052 — TÜRKİYE'],
  ['AA', 'AH', '388 — GÜNEY AFRİKA CUMHURİYETİ'],
  ['MA', 'ME', '664 — HİNDİSTAN'],
  ['ML', 'MR', '680 — TAYLAND'],
]

/** Şasiden menşe; çok fabrikalı markada fabrika kodu bilinmiyorsa '' (tahmin yapılmaz). */
export function sasidenMense(sasi: unknown): string {
  const ham = String(sasi ?? '').trim().toUpperCase()
  const v = ham.replace(/[\s-]/g, '')
  if (v.length < 3) return ''
  const wmi = v.slice(0, 3)
  const kayit = MENSE_FABRIKA.find((g) => g.wmi.includes(wmi))
  if (kayit) {
    const fabrika = kayit.tumu ?? (v.length === 17 ? kayit.kodlar?.[v[10]] : undefined)
    return fabrika ? (GUMRUK_KODU[fabrika[0]] ?? fabrika[0]) : ''
  }
  const c2 = ham.slice(0, 2)
  return WMI3[ham.slice(0, 3)] ?? ILK_HANE[ham[0]] ?? ARALIK.find(([a, z]) => c2 >= a && c2 <= z)?.[2] ?? ''
}

/** Portaldaki menşe rozetinin metni: şasinin fabrika kodu (çok fabrikalı markada 11. hane) ne diyor? */
export function menseNotu(sasi: unknown, girilen: string): { metin: string; uyari: boolean } | null {
  const v = String(sasi ?? '').toUpperCase().replace(/[\s-]/g, '')
  const kayit = v.length >= 3 ? MENSE_FABRIKA.find((g) => g.wmi.includes(v.slice(0, 3))) : undefined
  if (!kayit) return null
  let fabrika = kayit.tumu
  let kaynak = `Şasi WMI: ${v.slice(0, 3)}`
  if (!fabrika) {
    fabrika = v.length === 17 ? kayit.kodlar?.[v[10]] : undefined
    if (!fabrika) {
      return { uyari: true, metin: v.length === 17 ? `Şasi 11. hane "${v[10]}" ${kayit.marka} için kesin fabrika göstermiyor; menşei kontrol edin.` : 'Şasi 17 hane değil, 11. hane (fabrika kodu) okunamadı.' }
    }
    kaynak = `Şasi 11. hane: ${v[10]}`
  }
  const aciklama = `${kaynak} - ${fabrika[1]} Fabrikası`
  const ad = girilen.replace(/^\d{3}\s*[—–-]\s*/, '').toLocaleUpperCase('tr').trim()
  return ad && ad !== fabrika[0]
    ? { uyari: true, metin: `Girilen menşe (${ad}) şasi fabrika koduyla uyuşmuyor: ${fabrika[0]} (${aciklama}).` }
    : { uyari: false, metin: `Menşe: ${fabrika[0]} (${aciklama})` }
}

/** Elle girilen > şasi > kayıt > TSE şablonu. Portalın son çare tahmini (marka, çıkış ülkesi) alınmadı. */
export function menseUlke(d: Arac): string {
  if (d.menseiManuel && d.mensei) return d.mensei
  return sasidenMense(d.sasi) || d.mensei || d.tseSablon?.['tse-uretildigiUlke'] || ''
}

const YAKITLAR = [
  'SAF ELEKTRİKLİ', 'BENZİN-HİBRİT', 'DİZEL-HİBRİT', 'BENZİN-PLUG-IN HİBRİT', 'DİZEL-PLUG-IN HİBRİT',
  'BENZİN', 'DİZEL', 'BENZİN-LPG',
]

/** Elle seçim > CoC'tan belirlenen tip > kayıttaki yakıt ve hibrit sınıfı. */
export function yakitTipi(d: Arac): string {
  for (const v of [d.yakitTahrikManuel, d.yakitTahrik]) if (v && YAKITLAR.includes(v)) return v
  const buyuk = (s: unknown) => String(s || '').toLocaleUpperCase('tr').replace(/İ/g, 'I')
  const sinif = buyuk(d.hibritSinifi || d.tseSablon?.['tse-hibritSinifi'])
  const y = buyuk(d.yakitTuru || d.tseSablon?.['tse-yakitTuru'] || d.yakit)
  const gtip = String(d.gtip || d.tseSablon?.['tse-gtipNo'] || '').replace(/\D/g, '')
  const hev = /\bNOVC/.test(sinif) ? 'NOVC' : /\bOVC/.test(sinif) ? 'OVC' : ''
  const dizel = /DIZEL|DIESEL|MOTORIN/.test(y)
  const benzin = /BENZIN|PETROL|GASOLINE|KURSUNSUZ|KURŞUNSUZ/.test(y)
  if (hev || /HIBRIT|HYBRID|\+\s*ELEKTR/.test(y)) {
    const plugIn = hev === 'OVC' || (!hev && /^8703[67]0/.test(gtip))
    return `${dizel ? 'DİZEL' : 'BENZİN'}${plugIn ? '-PLUG-IN HİBRİT' : '-HİBRİT'}`
  }
  if (/ELEKTR|ELECTR/.test(y) && !dizel && !benzin) return 'SAF ELEKTRİKLİ'
  if (/LPG/.test(y)) return 'BENZİN-LPG'
  return dizel ? 'DİZEL' : benzin ? 'BENZİN' : ''
}

const GIRIS_GUMRUKLERI: Record<string, string> = {
  '220200': 'Kapıkule',
  '220400': 'Kapıkule Gar',
  '221300': 'Hamzabeyli',
  '220500': 'İpsala',
  '220600': 'Uzunköprü',
  '220700': 'Pazarkule',
  '220800': 'Dereköy',
  '080200': 'Sarp',
  '041600': 'Gürbulak',
  '210400': 'Habur',
  '651000': 'Kapıköy',
  '342400': 'Yeşilköy',
  '341300': 'Muratbey',
  '341200': 'Erenköy',
  '343100': 'Ambarlı',
  '410500': 'Dilovası',
  '351000': 'Çeşme',
  '343400': 'Pendik',
  '343500': 'Halkalı Gar',
}

export function girisGumrugu(d: Arac): string {
  const kod = String(d.girisGumrukKodu ?? '').trim()
  return GIRIS_GUMRUKLERI[kod] ? `${GIRIS_GUMRUKLERI[kod]} (${kod})` : kod
}
