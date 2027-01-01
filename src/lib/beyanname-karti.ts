// Portaldaki "Beyanname Hazırlık & İş Emri Kartı"nın (bkKartDoldur) salt okunur karşılığı.
// Hiçbir yere yazmaz. Portaldan bilerek ayrılan noktalar:
//   - BİLGE kullanıcı/TC ve şifre okunmaz (firma giriş bilgisi; scripts/kontrol.mjs yasaklar).
//   - Portalın cihazda/kodda tuttuğu navlun hesap makinesi ve şasiye sabit değer tablosu kullanılmaz.
// Alan eşleşmeleri `npm run karsilastir` ile portalın kendi fonksiyonuna karşı sınanır.
import { transferleriBul } from './arac'
import { sayiOku, tarihGoster } from './bicim'
import { tarifeNotu } from './gtip-oneri'
import { menseNotu, menseUlke } from './kunye'
import type { Arac } from './tipler'

export interface KartAlani {
  ad: string
  deger: string
  /** Panoya yalnız bu yazılır (BİLGE'ye yapıştırmak için); boşsa değer. */
  kopya?: string
  /** Kayıtta olmayan, elle tamamlanacak alan. */
  eksik?: boolean
  not?: string
  uyari?: boolean
  genis?: boolean
}
export interface KartBolumu { baslik: string; alanlar: KartAlani[] }
export interface Kart {
  bolumler: KartBolumu[]
  banka: { kod: string; ad: string }
  transferler: { belgeId: string; tutar: string; not?: string }[]
  eksikler: string[]
}
export interface BankaListesi { bankalar: Record<string, string>; veri: string }

/** Portaldaki BEYANNAME_FIRMA_SABITLERI; portalın herkese açık kodundaki değerler. */
const FIRMA_SABITLERI: Record<string, { unvan: string; vergiNo: string; otvMuafiyetNo: string }> = {
  'ŞAMNU GT': {
    unvan: 'ŞAMNU GT MOTORLU ARAÇLAR SANAYİ VE TİCARET LİMİTED ŞİRKETİ',
    vergiNo: '4110376487',
    otvMuafiyetNo: '25243160111096067013069/1',
  },
  'FF OTOMOTİV': {
    unvan: 'FF OTOMOTİV SANAYİ VE TİCARET ANONİM ŞİRKETİ',
    vergiNo: '3851704324',
    otvMuafiyetNo: '26243160111096081978046/1',
  },
}

// Resmî NCTS adres listesi (13.10.2026); portaldaki GUMRUK_GIRIS_KODLARI ile aynı
const GUMRUKLER: Record<string, string> = {
  '220200': 'KAPIKULE',
  '220400': 'KAPIKULE GAR',
  '221300': 'HAMZABEYLİ',
  '220500': 'İPSALA',
  '220600': 'UZUNKÖPRÜ',
  '220700': 'PAZARKULE',
  '220800': 'DEREKÖY',
  '080200': 'SARP',
  '041600': 'GÜRBULAK',
  '210400': 'HABUR',
  '651000': 'KAPIKÖY',
  '342400': 'YEŞİLKÖY',
  '341300': 'MURATBEY',
  '341200': 'ERENKÖY',
  '343100': 'AMBARLI',
  '410500': 'DİLOVASI',
  '351000': 'ÇEŞME',
  '343400': 'PENDİK',
  '343500': 'HALKALI GAR',
}

type Ulke = [ulke: string, kod: string, isaret: string]
const PLAKA: Record<string, Ulke> = {}
for (const [isaretler, ulke, kod] of [
  ['TR', 'Türkiye', '052'], ['D DE', 'Almanya', '004'], ['F', 'Fransa', '001'], ['I', 'İtalya', '005'],
  ['NL', 'Hollanda', '003'], ['BG', 'Bulgaristan', '068'], ['RO', 'Romanya', '066'], ['PL', 'Polonya', '060'],
  ['IR', 'İran', '616'], ['IRQ', 'Irak', '612'], ['GE', 'Gürcistan', '076'], ['AZ', 'Azerbaycan', '078'],
  ['RUS', 'Rusya', '075'], ['UA', 'Ukrayna', '072'], ['UK GB', 'Birleşik Krallık', '006'], ['A AT', 'Avusturya', '038'],
  ['CH', 'İsviçre', '036'], ['GR', 'Yunanistan', '009'],
]) for (const i of isaretler.split(' ')) PLAKA[i] = [ulke, kod, isaretler.split(' ')[0]]

const PLAKA_GURULTU = /^\s*(?:(?:T[Iİ]R|TIR|DORSE|ÇEK[Iİ]C[Iİ]|CEKICI|PLAKA(?:S[Iİ])?|ARAÇ|ARAC|NO)\b\s*(?:\d{1,4}\b)?\s*[:.#-]?\s*)+/

function plakaParcasi(x: string): string {
  let s = x.toLocaleUpperCase('tr').replace(/\s+/g, ' ').trim()
  while (PLAKA_GURULTU.test(s)) s = s.replace(PLAKA_GURULTU, '').trim()
  if (/^\d{1,4}$/.test(s) || !/\d/.test(s) || !/[A-Z]/.test(s)) return ''
  const tr = s.replace(/[\s-]/g, '').match(/^(0[1-9]|[1-7]\d|8[01])([A-Z]{1,3})(\d{2,5})$/)
  return tr ? `${tr[1]} ${tr[2]} ${tr[3]}` : s
}

/** Sıra: açık ülke eki (/BG, (BG)) → TR plaka biçimi → Bulgar biçimi → sondaki ülke kodu. */
export function plakaUlkesi(metin: unknown): Ulke | null {
  if (!metin) return null
  const p = String(metin).toLocaleUpperCase('tr').replace(/İ/g, 'I').replace(/\s+/g, ' ').trim()
  for (const ek of (p.match(/[/(-]\s*[A-Z]{1,3}\s*\)?(?=$|[\s/,;)])/g) ?? []).reverse()) {
    const u = PLAKA[ek.replace(/[^A-Z]/g, '')]
    if (u) return u
  }
  const ilk = p.split(/[/,;]/).map(plakaParcasi).filter(Boolean)[0] ?? ''
  if (/^(0[1-9]|[1-7]\d|8[01])\s*[A-Z]{1,3}\s*\d{2,5}$/.test(ilk)) return PLAKA.TR
  if (/^[ABCEHKMOPTXY]{1,2}\s?\d{4}\s?[ABCEHKMOPTXY]{2}$/.test(ilk)) return PLAKA.BG
  const son = p.match(/\s([A-Z]{2,3})$/)
  return (son && PLAKA[son[1]]) || null
}

const metin = (v: unknown) => String(v ?? '').trim()
const ilkDolu = (...l: unknown[]) => l.map(metin).find(Boolean) ?? ''
const sablon = (d: Arac, k: string) => metin(d.tseSablon?.[`tse-${k}`])
/** Büyük harf, Türkçesiz, sözcükleri boşlukla çevrili: ' SAMNU GT '. */
const sade = (s: unknown) =>
  ` ${String(s || '').toLocaleUpperCase('tr').replace(/[ÇĞİÖŞÜ]/g, (c) => ({ Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' })[c]!)
    .replace(/[^A-Z0-9]+/g, ' ').trim()} `

function firmaAnahtari(firma: unknown): string {
  const n = (s: unknown) => String(s || '').toLocaleUpperCase('tr').replace(/İ/g, 'I').replace(/[^A-ZÇĞÖŞÜ0-9]/g, '')
  const f = n(firma)
  return (f && Object.keys(FIRMA_SABITLERI).find((k) => f.startsWith(n(k)) || n(k).startsWith(f))) || ''
}

// --- Teknik bilgiler: TSE şablonu → araç kaydı ---

const TEKNIK = {
  motorGucu: (v: string) => { const n = parseFloat(v.replace(',', '.')); return n >= 5 && n <= 1500 ? v.replace(/\.0+$/, '') : '' },
  silindirHacmi: (v: string) => { const n = parseInt(v.replace(/[.\s]/g, ''), 10); return n >= 50 && n <= 10000 ? String(n) : '' },
  silindirSayisi: (v: string) => { const n = parseInt(v, 10); return /^\d{1,2}$/.test(v) && n >= 1 && n <= 16 ? String(n) : '' },
  yakitTuru: (v: string) => v,
  ticariAd: (v: string) => {
    const s = v.replace(/^(?:0\.2\.1\.?\s*)?(?:Ticari\s+(?:Ad[ıi]|[İIi]sim(?:leri)?|ism[ie])|Commercial\s+names?|Handelsbezeichnung(?:en)?)\s*[:.]?\s*/i, '').trim()
    return /^[-–—.:\s]*$/.test(s) ? '' : s
  },
}
const teknik = (d: Arac, k: keyof typeof TEKNIK) => {
  const gecerli = (v: unknown) => (metin(v) ? TEKNIK[k](metin(v)) : '')
  return gecerli(d.tseSablon?.[`tse-${k}`]) || gecerli(d[k])
}

/** GTİP alt pozisyonu yakıtı belirler; belirlemiyorsa kayıttaki yakıt kalır. */
function gtipYakiti(yakit: string, gtip: string): string {
  const g = gtip.replace(/\D/g, '')
  const bas = (...l: string[]) => l.some((p) => g.startsWith(p))
  if (bas('870321', '870322', '870323', '870324', '870431', '870432')) return 'Benzin'
  if (bas('870331', '870332', '870333', '870421', '870422')) return 'Dizel'
  if (bas('870340', '870360')) return 'Hibrit'
  if (bas('870350', '870370')) return 'Dizel+Elektrikli'
  return bas('870380') ? 'Elektrikli' : yakit
}

// --- ÖTV açıklaması ve motor numarası kuralı (bkMotorNoKural) ---

function otvAciklamasi(d: Arac): string {
  const sayi = (v: unknown) => { const m = String(v || '').replace(/\s/g, '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : 0 }
  const U = (v: unknown) => String(v || '').toLocaleUpperCase('tr').replace(/İ/g, 'I')
  const yakit = U(ilkDolu(d.yakitTuru, d.yakit, sablon(d, 'yakitTuru')))
  const gtip = ilkDolu(d.gtip, sablon(d, 'gtipNo')).replace(/\D/g, '')
  let cc = sayi(ilkDolu(d.silindirHacmi, d.motorHacmi, d.cc, sablon(d, 'silindirHacmi'), /^\s*\d{3,4}\s*(?:cc|cm|ccm)?\s*$/i.test(d.motor || '') ? d.motor : ''))
  if (cc > 0 && cc < 20) cc = Math.round(cc * 1000)
  const kw = sayi(ilkDolu(d.motorGucu, d.kw, sablon(d, 'motorGucu')))
  const cekis = U([d.ceker, d.dortCeker === true ? '4X4' : d.dortCeker, d.model, d.ticariAd, sablon(d, 'ticariAd')].filter(Boolean).join(' '))
  const dortCeker = /4X4|AWD|4WD|4MATIC|QUATTRO|XDRIVE|4MOTION|ALL4|4XMOTION|ALLRAD/.test(cekis)
  let kayitli = sayi(ilkDolu(d.otvOrani, d.otvOran, d.otv))
  if (kayitli > 0 && kayitli <= 3) kayitli = Math.round(kayitli * 100)
  const yaz = (oran: number, sinif: string) => `İhtiyaca Binaen DEMC (%${kayitli || oran} ÖTV — ${sinif})`

  if (/^8711/.test(gtip) || /MOTOSIKLET|MOTORCYCLE/.test(`${yakit} ${cekis}`))
    return cc > 250 ? yaz(37, '87.11 Motosiklet (>250 cm³)') : yaz(8, '87.11 Motosiklet (≤250 cm³)')
  if (/^8704/.test(gtip))
    return dortCeker ? yaz(50, '87.04 Eşya Taşımaya Mahsus 4x4 Kamyonet') : yaz(4, '87.04 Eşya Taşımaya Mahsus Araç (Kamyonet/Ticari)')
  if (/^870380/.test(gtip) || (/ELEKTR|ELECTRIC|BEV/.test(yakit) && !/BENZIN|DIZEL|DIESEL|PETROL|HIBRIT|HYBRID|\+/.test(yakit)))
    return kw > 160 ? yaz(50, '87.03 Elektrikli Araç (>160 kW)') : yaz(10, '87.03 Elektrikli Araç (≤160 kW)')
  if (/^8703[67]0/.test(gtip) || /PLUG|PHEV|OVC-HEV|\bOVC\b|SARJ EDILEBILIR/.test(`${yakit} ${cekis}`)) {
    if (cc && cc <= 1600) return yaz(45, '87.03 Plug-in Hibrit (≤1600 cm³)')
    if (cc && cc <= 1800) return yaz(85, '87.03 Plug-in Hibrit (1600-1800 cm³)')
    return yaz(150, '87.03 Plug-in Hibrit (>1800 cm³)')
  }
  if (/^8703[45]0/.test(gtip) || /HIBRIT|HYBRID|HEV|\+ELEKTR/.test(yakit))
    return yaz(cc > 2500 ? 220 : cc > 1800 ? 150 : 80, '87.03 Hibrit Binek Otomobil')
  const tur = /DIZEL|DIESEL/.test(yakit) || /^87033[2-3]/.test(gtip) ? 'Dizel' : 'Benzinli'
  if (cc > 2000) return yaz(220, `87.03 ${tur} Binek (>2000 cm³)`)
  if (cc > 1600) return yaz(150, `87.03 ${tur} Binek (1600-2000 cm³)`)
  if (cc > 0) return yaz(80, `87.03 ${tur} Binek (≤1600 cm³)`)
  return kayitli ? `İhtiyaca Binaen DEMC (%${kayitli} ÖTV)` : 'İhtiyaca Binaen DEMC'
}

const OTV_MUAF_FIRMALAR = ['SAMNU GT', 'FF OTOMOTIV', 'MASKAR', 'SANDIKCI']
const ABD_MARKALAR = ['CHEVROLET', 'CADILLAC', 'GMC', 'DODGE', 'RAM', 'JEEP', 'BUICK', 'CHRYSLER', 'LINCOLN', 'HUMMER', 'PONTIAC', 'TESLA']
const ABD_FORD = ['F 150', 'F150', 'MUSTANG', 'BRONCO', 'EXPEDITION', 'EXPLORER', 'RANGER']

function evrakMotorNo(d: Arac): string {
  for (const v of Object.values(d.evrakAlanlari ?? {})) {
    const m = v && typeof v === 'object' ? (v as { motorNo?: unknown }).motorNo : null
    const x = m && typeof m === 'object' ? (m as { deger?: unknown }).deger : m
    if (metin(x)) return metin(x).toUpperCase()
  }
  return ''
}

interface MotorNo { deger: string; not: string; uyari?: boolean; sabit?: boolean }

function motorNoKurali(d: Arac, gercekNo: string): MotorNo {
  const gercek = gercekNo || evrakMotorNo(d)
  const dortFirma = OTV_MUAF_FIRMALAR.some((k) => sade(d.firma).includes(` ${k} `))
  const ack = metin(d.otvMuafiyetAck)
  const otvMetni = FIRMA_SABITLERI[firmaAnahtari(d.firma)]?.otvMuafiyetNo || ack || otvAciklamasi(d)
  if (sade(dortFirma ? ack : otvMetni).includes(' IHTIYACA BINAEN ')) {
    const marka = sade([d.marka, d.model, d.ticariAd, sablon(d, 'marka'), sablon(d, 'ticariAd')].join(' '))
    const var_ = (k: string) => marka.includes(` ${k} `)
    const vin = String(d.sasi || '').replace(/\s/g, '').toUpperCase()
    const amerikan = /^[1-5]/.test(vin) || ABD_MARKALAR.some(var_) || (var_('FORD') && ABD_FORD.some(var_)) ||
      / (400|404|412|AMERIKA|KANADA|MEKSIKA) /.test(sade(d.mensei))
    if (amerikan) {
      const not = 'İhtiyaca Binaen · ABD/Meksika/Kanada — Şasi Son 8'
      return vin.length >= 8 ? { deger: vin.slice(-8), not, sabit: true } : { deger: '', not: `${not}; şasi no eksik`, uyari: true }
    }
    return { deger: gercek, not: `İhtiyaca Binaen · Amerikan dışı — Gerçek Motor No${gercek ? '' : ' (mutlaka girilmeli)'}`, uyari: !gercek }
  }
  const y = sade([d.yakitTuru, sablon(d, 'yakitTuru'), d.yakit].filter(Boolean).join(' '))
  const cc = parseFloat(String(d.silindirHacmi || sablon(d, 'silindirHacmi') || '').replace(',', '.')) || 0
  const elektrik = /ELEKTRIK|ELECTRIC| BEV /.test(y)
  const hibrit = /HIBRIT|HYBRID|PHEV|PLUG/.test(y)
  const yakitli = /BENZIN|DIZEL|DIESEL|PETROL|GASOLINE|LPG|CNG/.test(y)
  if (elektrik && !hibrit && !yakitli && !(cc > 0)) return { deger: '0', not: 'TPS ÖTV Muafiyet · Saf Elektrik — 0', sabit: true }
  if (!elektrik && !hibrit && !yakitli) return { deger: '', not: 'TPS ÖTV Muafiyet; yakıt türü belirsiz', uyari: true }
  return { deger: '.', not: 'TPS ÖTV Muafiyet · Yakıtlı/Hibrit — Nokta (.)', sabit: true }
}

function motorNo(d: Arac): MotorNo {
  const oto = motorNoKurali(d, d.motorNoManuel ? '' : metin(d.motorNo))
  const elle = d.motorNoManuel ? metin(d.motorNo) : ''
  if (!elle) return oto
  const celiski = !!(oto.sabit && oto.deger && elle !== oto.deger)
  return { deger: elle, uyari: celiski, not: celiski ? `Elle girilen değer kuralla uyuşmuyor; kural: ${oto.deger}` : `${oto.not} · elle girildi` }
}

// --- Rejim, banka, transfer ---

function antrepoVar(d: Arac): boolean {
  const dolu = (v: unknown) => !!metin(v) && !/^[-–—]+$/.test(metin(v))
  if ([d.antTarih, d.antrepoTarihi, d.antrepoBeyanname, d.antrepoNo].some(dolu) || d.antrepoEvrakVar === true) return true
  if (d.evrakler?.ANTREPO === true || d.evrakler?.ANT === true) return true
  if ([...Object.keys(d.taranmisEvraklar ?? {}), ...Object.values(d.taranmisEvraklar ?? {})].some((x) => /ANTREPO/i.test(String(x || '')))) return true
  return Object.entries(d.evrakAlanlari ?? {}).some(([k, v]) => /antrepo/i.test(k) && dolu((v as { deger?: unknown })?.deger ?? v))
}

function rejimKodu(d: Arac): string {
  const elle = metin(d.rejimKodu)
  if (elle && (d.rejimKoduManuel || elle !== '4000')) return elle
  return antrepoVar(d) ? '4071' : elle || '4000'
}

function bankaTemizle(v: unknown): string {
  return String(v || '').replace(/\s+/g, ' ').trim()
    .replace(/\bBanka\s+Şube(?:\s+Bilgi(?:si|leri)?)?\b/gi, ' ').replace(/^(?:Banka(?:\s+Ad[ıi])?|Şube)\s*:?\s*/i, '')
    .replace(/\s+(?:Banka|Şube)\s*:?\s*$/i, '').replace(/^\d{1,5}\s*[-–—]\s*/, '').replace(/\s*BANKA\s*ŞUBES[İI]\s*$/i, '')
    .replace(/\s+/g, ' ').trim().replace(/\s+A\.?(?:\s*Ş\.?)?$/i, ' A.Ş.').replace(/\s+T\.?\s?A\.?(?:\s*O\.?)?$/i, ' T.A.O.')
    .toLocaleUpperCase('tr')
}

function banka28Adi(bankaAdi: unknown, subeKodu: unknown, subeAdi: unknown): string {
  let sube = String(subeAdi || '').replace(/\s+/g, ' ').trim().replace(/^Şube\s*:?\s*/i, '')
  const km = sube.match(/^(\d{1,6})\s*[-–—]?\s*(.*)$/)
  let kod = String(subeKodu || '').replace(/\D/g, '')
  if (km) { kod ||= km[1]; sube = km[2] }
  sube = sube.replace(/\s+(?:Banka|Şube)\s*:?\s*$/i, '').trim().toLocaleUpperCase('tr')
  if (sube && !/ŞUBES[İI]$/.test(sube)) sube += ' ŞUBESİ'
  kod = kod ? kod.padStart(5, '0').slice(-5) : ''
  return [bankaTemizle(bankaAdi), sube ? (kod ? `${kod} ` : '') + sube : ''].filter(Boolean).join(' — ')
}

const kod12Bul = (s: unknown) => String(s || '').match(/(?:^|\D)(\d{12})(?!\d)/)?.[1] ?? ''

function bankaVeTransferler(d: Arac, liste: BankaListesi | null): Pick<Kart, 'banka' | 'transferler'> {
  const transferler = transferleriBul(d)
  const son = transferler.findLast((t) => t.bankaAdi || t.eftKodu) ?? transferler.at(-1)
  const kayitli = metin(d.bilgeBankaKodu).replace(/\D/g, '')
  const transferKodu = transferler.map((t) => {
    const k = metin(t.bilgeBankaKodu).replace(/\D/g, '')
    return k.length === 12 ? k : kod12Bul([t.belgeId, t.bankaAdi, t.subeAdi, t.not].join(' '))
  }).find(Boolean)
  const kod = kayitli || transferKodu || metin(son?.bilgeBankaKodu)

  const satir = kod.length === 12 && liste ? `\n${liste.veri}`.split(`\n${kod}\t`)[1]?.split('\n')[0] : undefined
  const resmiBanka = liste?.bankalar[kod.slice(0, 4)]
  const sonBanka = [son?.bankaAdi, son?.subeAdi].filter(Boolean).join(' — ')
  const ad = metin(d.banka28Kilit) ||
    (satir && resmiBanka ? banka28Adi(resmiBanka, kod.slice(4, 9), satir)
      : sonBanka && !/^\d{12}$/.test(sonBanka) ? banka28Adi(son?.bankaAdi, son?.subeKodu, son?.subeAdi) : '')

  // Tutarı okunamayan tek satırın tutarı = fatura bedeli − diğer transferler.
  const n = (v: unknown) => Math.max(sayiOku(v) ?? 0, 0)
  const bedel = n(d.fatura)
  const dolu = transferler.reduce((a, t) => a + n(t.tutar), 0)
  const tutarsiz = transferler.filter((t) => !n(t.tutar)).length
  const sira = (t: unknown) => { const m = tarihGoster(t).match(/(\d{2})\.(\d{2})\.(\d{4})/); return m ? m[3] + m[2] + m[1] : '99999999' }
  return {
    banka: { kod, ad: ad.replace(/\s*[—–-]?\s*BANKA\s*ŞUBES[İI]\s*$/i, '') },
    transferler: [...transferler].sort((a, b) => sira(a.tarih).localeCompare(sira(b.tarih))).map((t) => {
      const hesap = !n(t.tutar) && tutarsiz === 1 && bedel > dolu
      const tutar = hesap ? Math.round((bedel - dolu) * 100) / 100 : n(t.tutar)
      const id = metin(t.belgeId)
      return {
        belgeId: /^\d{20,25}$/.test(id) ? `${id}/1` : id,
        tutar: [tutar ? `${tutar.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ${metin(t.doviz) || 'EUR'}` : '', metin(t.tarih) && `( ${tarihGoster(t.tarih)} )`].filter(Boolean).join(' '),
        not: hesap ? 'tutar faturadan hesaplandı' : undefined,
      }
    }),
  }
}

// --- Kart ---

const sayiYaz = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })

/** Boş değer "eksik" olur. */
function alan(ad: string, deger: unknown, ek: Partial<KartAlani> = {}): KartAlani {
  const v = metin(deger)
  return { ad, ...ek, deger: v, eksik: ek.eksik ?? !v }
}
const varsayilan = (yok: boolean): Partial<KartAlani> => (yok ? { not: 'kayıtta yok, portalın varsayılanı', uyari: true } : {})
const noTarih = (no: unknown, tarih: unknown) => [metin(no), tarihGoster(tarih)].filter(Boolean).join(' / ')
/** No ya da tarihten biri boşsa alan eksik sayılır. */
const noTarihAlani = (ad: string, no: unknown, tarih: unknown) =>
  alan(ad, noTarih(no, tarih), { kopya: metin(no), eksik: !metin(no) || !metin(tarih) })

export function beyannameKarti(
  d: Arac, ek: { vergiNo?: string; bankaListesi?: BankaListesi | null; tarife?: Map<string, string> } = {},
): Kart {
  const sab = FIRMA_SABITLERI[firmaAnahtari(d.firma)]
  const gtip = ilkDolu(d.gtip, sablon(d, 'gtipNo'))
  const otv = sab?.otvMuafiyetNo || metin(d.otvMuafiyetAck) || otvAciklamasi(d)
  const otvEki: Partial<KartAlani> = sab || metin(d.otvMuafiyetAck) ? {} : { not: 'otomatik öneri, kontrol edin', uyari: true }

  const teslim = metin(d.teslim || 'CIF').toLocaleUpperCase('tr')
  const cikis = ilkDolu(d.cikisUlke, sablon(d, 'ithalatUlkesi'))
  const cikisUlke = cikis || '004 — ALMANYA'
  const teslimSekli = metin(d.teslimKart) || (teslim.includes('/') ? teslim
    : /^CIF\b/.test(teslim) ? 'CIF/İSTANBUL'
      : /^EXW\b/.test(teslim) ? `EXW/${cikisUlke.split('—').at(-1)!.trim().toLocaleUpperCase('tr')}` : teslim)

  const mense = menseUlke(d)
  const notu = menseNotu(d.sasi, mense)
  const KOD = /\b(\d{2}[A-Z]{2}\d{7,12})\b/
  const gonderici = metin(d.gonderici)
  const eori = gonderici.match(KOD)?.[1] ?? metin(d.gondericiKodu)
  const unvan = gonderici.replace(KOD, '').replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '')

  const faturaTarih = d.faturaTarih || d.faturaTarihi
  const fatura = sayiOku(d.fatura)
  // Navlun faturası yalnız navlunun bedele dahil olmadığı teslim şekillerinde istenir.
  const navlunAyri = /^(EXW|FCA|FOB|FAS)\b/.test(teslim)
  const dahil = `${teslim.split(/[\s/]/)[0]} Dahil`
  let navlunFatura: KartAlani, navlunTutar: KartAlani, navlunFatura44: KartAlani
  if (navlunAyri) {
    const n = (v: unknown) => Math.max(sayiOku(v) ?? 0, 0)
    const eskiVarsayilan = !d.navlunFaturaNo && n(d.navlunTutar) === 1850 && (!n(d.sigortaTutar) || n(d.sigortaTutar) === 50)
    const sKayit = eskiVarsayilan ? 0 : n(d.sigortaTutar)
    let navlun = eskiVarsayilan ? 0 : n(d.navlunTutar)
    const toplam = n(d.navlunToplam)
    if (!d.navlunManuel && toplam > sKayit && (!navlun || (Math.abs(navlun + sKayit - toplam) > 0.01 && Math.abs(navlun - toplam) > 0.01)))
      navlun = Math.round((toplam - sKayit) * 100) / 100
    const sigorta = sKayit || 50
    const ayni = !!metin(d.navlunFaturaNo) && metin(d.navlunFaturaNo).toUpperCase() === metin(d.faturaNo).toUpperCase()
    navlunFatura = noTarihAlani('Navlun Fatura No & Tarih', d.navlunFaturaNo, d.navlunFaturaTarih)
    if (ayni) Object.assign(navlunFatura, { not: 'araç fatura no ile aynı, kontrol edin', uyari: true })
    navlunTutar = alan('Navlun & Sigorta Tutarı (€)', navlun ? `${sayiYaz(navlun)} € + ${sayiYaz(sigorta)} € Sigorta = ${sayiYaz(navlun + sigorta)} €` : '',
      { kopya: navlun ? sayiYaz(navlun) : '', ...(navlun && !sKayit ? { not: 'sigorta 50 € varsayılan', uyari: true } : {}) })
    navlunFatura44 = { ...navlunFatura }
  } else {
    navlunFatura = alan('Navlun Fatura No & Tarih', `- (${dahil})`)
    navlunTutar = alan('Navlun & Sigorta Tutarı (€)', dahil)
    navlunFatura44 = alan('Navlun Fatura No & Tarih', '-')
  }

  const motor = motorNo(d)
  const ticariAd = teknik(d, 'ticariAd') || metin(d.model)
  const guc = teknik(d, 'motorGucu')
  const hacim = teknik(d, 'silindirHacmi')
  const silindir = teknik(d, 'silindirSayisi')
  const gKod = metin(d.girisGumrukKodu)
  const plaka = d.tirPlaka || d.plaka
  const ulke = plakaUlkesi(plaka)
  const hamNet = [d.net, d.netAgirlik, sablon(d, 'netAgirlik')].map(metin).find((v) => v && v !== '-') ?? ''
  const net = sayiOku(hamNet)
  const btk = metin(d.btkYaziNo)
  const aracFatura = noTarihAlani('Araç Fatura No & Tarih', d.faturaNo, faturaTarih)
  const { banka, transferler } = bankaVeTransferler(d, ek.bankaListesi ?? null)
  const portalda: Partial<KartAlani> = { eksik: false, not: 'v2 giriş bilgisi okumaz' }

  const bolumler: KartBolumu[] = [
    { baslik: '1. Firma Sabitleri & BİLGE Giriş Bilgileri', alanlar: [
      alan('Firma Unvanı', sab?.unvan || d.firma),
      alan('Vergi No', ilkDolu(sab?.vergiNo, ek.vergiNo, d.vergiNo, d.firmaVergiNo)),
      alan('BİLGE Kullanıcı / TC', 'Mevcut portaldaki karttan', portalda),
      alan('BİLGE Şifre', 'Mevcut portaldaki karttan', portalda),
      alan('TPS ÖTV Muafiyet No (234/1)', otv, { genis: true, ...otvEki }),
      alan('37. Kutu Rejim Kodu', rejimKodu(d)),
      alan('Alıcı / Satıcı İlişkisi', '6'),
    ] },
    { baslik: '2. Araç, Fatura ve Menşe Bilgileri', alanlar: [
      alan('Şasi No (VIN)', d.sasi),
      alan('Marka / Model / Yıl / Renk', [d.marka, d.model, d.yil, d.renk].map((v) => metin(v) || '-').join(' / '),
        { eksik: [d.marka, d.model, d.yil, d.renk].some((v) => !metin(v)) }),
      alan('Araç Ticari Adı', ticariAd),
      alan('Motor Numarası', motor.deger, { not: motor.not, uyari: motor.uyari }),
      alan('GTİP Kodu', gtip, tarifeNotu(ek.tarife, gtip)),
      alan('Motor Gücü (kW)', guc && `${guc} kW`, { kopya: guc }),
      alan('Motor Silindir Hacmi (cm³)', hacim && `${hacim} cm³`, { kopya: hacim }),
      alan('Silindir Sayısı', silindir && `${silindir} Silindir`, { kopya: silindir }),
      alan('Yakıt Türü', gtipYakiti(teknik(d, 'yakitTuru'), gtip)),
      { ...aracFatura },
      alan('Araç Fatura Tutarı', fatura ? `${sayiYaz(fatura)} EUR` : '', { kopya: fatura ? String(fatura).replace('.', ',') : '' }),
      navlunFatura,
      navlunTutar,
      alan('Teslim Şekli', teslimSekli),
      alan('Menşe Ülke', mense, notu ? { not: notu.metin, uyari: notu.uyari } : {}),
      alan('Çıkış Ülkesi', cikisUlke, varsayilan(!cikis)),
      alan('Gönderici / İhracatçı', [eori, unvan].filter(Boolean).join(' - '), { genis: true }),
      ...(metin(d.not) ? [alan('Not', d.not, { genis: true })] : []),
    ] },
    { baslik: '3. Gümrük İdaresi ve Taşıma Bilgileri', alanlar: [
      alan('Giriş Gümrük Kapısı & Kodu', gKod && `${gKod} - ${GUMRUKLER[gKod] ?? 'resmî listede yok, kontrol edin'}`, {
        kopya: gKod,
        ...(!gKod ? { not: 'T1/T2 51. kutu okunamadı', uyari: true }
          : !GUMRUKLER[gKod] ? { uyari: true }
            : d.girisGumrukKaynak ? { not: `Kaynak: ${metin(d.girisGumrukKaynak)}` } : {}),
      }),
      alan('Taşıyıcı Tır Plakası', plaka),
      alan('Taşıyıcı Ülke', ulke?.[0] ?? d.tirUlke),
      alan('Plaka / BİLGE Kodu', ulke ? `${ulke[1]} / ${ulke[2]}` : d.tirUlkeKodu),
      alan('Özet Beyan No', d.ozetBeyan),
      alan('Kap Adedi', '1'),
    ] },
    { baslik: '4. TPS İzinleri, 28. Kutu Banka ve Transfer Referansları', alanlar: [
      aracFatura,
      navlunFatura44,
      noTarihAlani('A.TR Dolaşım Belgesi No & Tarih', d.atrNo, d.atrTarih),
      alan('Net Ağırlık (38. Kutu)', net ? `${sayiYaz(net)} kg` : hamNet, { kopya: net ? String(net).replace('.', ',') : hamNet }),
      alan('TPS ÖTV Muafiyet No (234/1)', otv, otvEki),
      alan('TPS TSE Belge No / Tarih', metin(d.tseBelgeNo) ? [metin(d.tseBelgeNo), metin(d.tseTarih)].filter(Boolean).join(' / ') : '', { kopya: metin(d.tseBelgeNo) }),
      alan('TPS BTK IMEI Yazı No', btk && !btk.includes('/') ? `${btk}/1` : btk),
      alan('Cihaz IMEI Numarası', d.imei || d.brut),
      alan('BİLGE 28. Kutu Kodu (12 Hane)', banka.kod, banka.kod && banka.kod.length !== 12 ? { not: '12 hane değil, kontrol edin', uyari: true } : {}),
      alan('28. Kutu Banka / Şube Adı', banka.ad),
    ] },
  ]
  const eksikler = [...new Set(bolumler.flatMap((b) => b.alanlar).filter((a) => a.eksik).map((a) => a.ad))]
  return { bolumler, banka, transferler, eksikler }
}

/** "Metin Kopyala" çıktısı. Giriş bilgisi satırları metne girmez. */
export function kartMetni(k: Kart): string {
  const satirlar = ['BEYANNAME İŞ EMRİ / ÖZET KARTI']
  for (const b of k.bolumler) {
    satirlar.push('', b.baslik.toLocaleUpperCase('tr'))
    for (const a of b.alanlar) {
      if (a.ad.startsWith('BİLGE Kullanıcı') || a.ad === 'BİLGE Şifre') continue
      satirlar.push(`${a.ad}: ${a.deger}${a.eksik ? `${a.deger ? ' ' : ''}(EKSİK)` : ''}`)
    }
  }
  k.transferler.forEach((t, i) => satirlar.push(`Transfer ${i + 1}: ${[t.belgeId, t.tutar].filter(Boolean).join(' · ')}`))
  return satirlar.join('\n')
}
