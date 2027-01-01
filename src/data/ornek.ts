import { gunEkle, tarihYaz } from '@/lib/bicim'
import type { Arac, CariHareket, FirmaMeta, GelecekArac, KiymetKaydi } from '@/lib/tipler'

// Tamamı uydurma kayıtlar: gerçek firma, şasi veya müşteri bilgisi içermez.
const FIRMALAR = ['ÖRNEK OTOMOTİV', 'DEMO MOTORS', 'DENEME İTHALAT', 'NUMUNE OTO']
const MODELLER: [marka: string, model: string, wmi: string, fiyat: number][] = [
  ['BMW', 'X5 XDRIVE50E', 'WBA', 78_500],
  ['MERCEDES-BENZ', 'GLC 300 E', 'W1N', 64_200],
  ['PORSCHE', 'MACAN 4', 'WP1', 82_900],
  ['LAND ROVER', 'DEFENDER 110', 'SAL', 71_300],
  ['AUDI', 'Q8 E-TRON', 'WAU', 69_750],
  ['FORD', 'MUSTANG GT', '1FA', 48_600],
  ['TOYOTA', 'LAND CRUISER', 'JTM', 88_400],
  ['VOLKSWAGEN', 'MULTIVAN', 'WV2', 57_900],
]
const RENKLER = ['SİYAH', 'BEYAZ', 'GRİ', 'LACİVERT']

/** Açık araçların kaç gün önce geldiği; ardiye kademelerinin sınırlarını da içerir. */
const ACIK_GUNLER = [0, 2, 5, 8, 11, 14, 17, 18, 19, 20, 23, 27, 31, 36, 42, 49, 50, 58, 66, 79, 80, 97, 124]
const KAPALI_GUNLER = [35, 48, 63, 77, 92, 104, 118, 133, 151, 169, 188, 204, 226, 247, 268, 291, 312, 330]

const sayiTR = (n: number) => n.toLocaleString('tr-TR')

export function ornekAraclar(bugun: Date): Arac[] {
  const once = (gun: number) => tarihYaz(gunEkle(bugun, -gun))

  const temel = (i: number, gun: number): Arac => {
    const [marka, model, wmi, fiyat] = MODELLER[i % MODELLER.length]
    const fatura = fiyat + (i % 5) * 1_250
    return {
      firma: FIRMALAR[(i * 3 + (i % 7)) % FIRMALAR.length],
      marka,
      model,
      yil: String(bugun.getFullYear() - (i % 9 === 4 ? 1 : 0)),
      renk: RENKLER[i % RENKLER.length],
      sasi: `${wmi}TEST${String(1_000_000_101 + i * 37)}`,
      tarih: once(gun),
      // Gerçek kayıtlardaki gibi karışık biçim: kimi sayı, kimi "78.500" metni.
      fatura: i % 2 ? fatura : sayiTR(fatura),
      teslim: i % 6 === 0 ? 'EXW' : 'CIF',
      ozetBeyan: i % 5 === 3 ? '' : `26${Math.floor(i / 3) % 4 === 1 ? '341300' : '342400'}IM${900_000 + Math.floor(i / 3)}`,
      gonderici: 'ÖRNEK AUTOHAUS GMBH',
      gtip: wmi === 'WAU' ? '870380109000' : '870323199000',
      yakitTuru: wmi === 'WAU' ? 'Elektrikli' : 'Benzin',
      brut: String(990_000_000_000_101 + i),
      net: sayiTR(1_850 + (i % 9) * 35),
      motorNo: `ORNEKMTR${1000 + i}`,
      mensei: '004 — ALMANYA',
      evrakLink: i % 7 === 6 ? '' : 'https://drive.google.com/drive/folders/ORNEK_KLASOR',
    }
  }

  const acik = ACIK_GUNLER.map((gun, i): Arac => {
    const tse = gun < 10 ? 0 : i % 3
    const d: Arac = {
      ...temel(i, gun),
      evrak: 'Açık',
      evrakler: { TSE: tse, ATR: i % 2 === 0, COC: gun > 15, ONAY: gun > 25, IMEI: i % 3 !== 0 },
    }
    if (gun > 25) Object.assign(d.evrakler!, { COO: true, ART44: true, EORI: true })
    if (gun > 40) {
      d.transferler = [
        { belgeId: `2026${10_000 + i}`, tutar: '40000', doviz: 'EUR', tarih: once(gun + 6), bankaAdi: 'ÖRNEK BANKASI', subeAdi: 'DEMO' },
        { belgeId: `2026${20_000 + i}`, tutar: '12500.50', doviz: 'EUR', tarih: once(gun + 2) },
      ]
      Object.assign(d, {
        bilgeBankaKodu: '000000000000', tirPlaka: '34 ORNEK 01', tirUlke: 'TÜRKİYE', girisGumrukKodu: '220200',
        atrNo: `A 00${1000 + i}`, atrTarih: once(gun + 3), btkYaziNo: `ORNEK-BTK-${i}`, mrnNo: `ORNEK-MRN-${i}`,
        faturaNo: `ORNEK-F-${i}`, faturaTarih: once(gun + 8),
      })
    }
    if (gun > 15) {
      const kimlik = (n: number) => `ORNEK_DOSYA_KIMLIGI_${1000 + i * 20 + n}`
      d.evrakAjani = { [kimlik(0)]: { ad: 'ornek-fatura.pdf', tur: 'fatura' } }
      d.taranmisEvraklar = Object.fromEntries(Array.from({ length: i % 2 ? 4 : 12 }, (_, n) => [kimlik(n), String(1_790_000_000_000 + n)]))
    }
    if (gun > 50) d.navlunTutar = '1500'
    if (tse > 0) d.tseBasvuruNo = `ORNEK-${2000 + i}`
    if (tse === 2) {
      d.ulmRaporNo = `ORNEK-ULM-${300 + i}`
      d.tseOnayTarihi = gunEkle(bugun, -Math.max(1, gun - 12)).toISOString()
    }
    if (gun > 20 && i % 4 !== 1) d.ekSure = once(gun - 18)
    if (gun > 60) d.antTarih = once(gun - 40)
    if (gun > 30 && i % 5 === 0) {
      d.kiymVv = once(gun - 22)
      d.kiymetYaziNo1 = `ORNEK-KY-${i}`
      if (i % 2) {
        d.kiymGt = once(gun - 28)
        d.kiymetGelenCevap = `ORNEK-CVP-${i}`
      } else if (gun > 60) {
        d.kiymetYaziNo2 = `ORNEK-TKT-${i}`
        d.tekitTarih = once(gun - 40)
      }
      d.kiymet = sayiTR(MODELLER[i % MODELLER.length][3] + 9_400)
    }
    if (i % 4 === 2) d.not = 'Örnek not: Yedek anahtar ve servis kitapçığı araçla birlikte teslim alındı.'
    return d
  })

  const kapali = KAPALI_GUNLER.map((gun, j): Arac => {
    const i = j + ACIK_GUNLER.length
    const matrah = Math.round(MODELLER[i % MODELLER.length][3] * 50)
    const gv = Math.round(matrah * 0.1)
    const kdvm = matrah + gv
    const kdv = Math.round(kdvm * 0.2)
    return {
      ...temel(i, gun),
      evrak: 'Kapalı',
      kapanisTarih: once(gun - 24),
      beynmCif: once(gun - 21),
      ...(j % 3 === 2 && { kiymVv: once(gun - 5), kiymGt: once(gun - 14), kiymetYaziNo1: `ORNEK-KY-K${j}` }),
      beyanname: `ORNEK-BYN-${5000 + j}`,
      kiymet: ['K.YOK', '0', sayiTR(matrah / 50 + 5_000)][j % 3],
      evrakler: { TSE: 2, ATR: true, COC: true, ONAY: true, IMEI: true },
      tseBasvuruNo: `ORNEK-${2500 + j}`,
      ulmRaporNo: `ORNEK-ULM-${400 + j}`,
      gvm: matrah,
      gv,
      kdvm,
      kdvTutari: kdv,
      toplamVergi: gv + kdv,
    }
  })

  return [...acik, ...kapali]
}

export function ornekKiymet(araclar: Arac[]): KiymetKaydi[] {
  const liste = araclar.filter((d, i) => d.kiymVv || i % 2 === 0).map((d, i): KiymetKaydi => ({
    marka: d.marka, model: d.model, yil: d.yil, renk: d.renk, sasi: d.sasi, tarih: d.tarih, fatura: d.fatura,
    kiymet: d.kiymet ?? '',
    durum: i % 9 === 4 ? 'K.VERMEDİ' : i % 9 === 7 ? 'K.YOK' : d.evrak === 'Kapalı' ? 'KAPALI - İşlem Tamam' : 'Açık',
  }))
  return [...liste, { marka: 'BMW', model: '320I', yil: 2024, renk: 'GRİ', sasi: 'WBATEST1999999001', tarih: '05.01.2025', fatura: '31.500', kiymet: '0', durum: 'Mahrece iade' },
    // Kayıt temizliği denenebilsin: eksik haneli şasi.
    { marka: 'BMW', model: '320I', yil: 2024, renk: 'GRİ', sasi: 'WBATEST19999990', tarih: '05..01.2025', fatura: '31.500', kiymet: '0', durum: 'Açık' }]
}

export function ornekGelecek(bugun: Date, araclar: Arac[]): GelecekArac[] {
  return [6, 0, -3, 14, 21, -20].map((gun, i): GelecekArac => {
    const [marka, model, wmi, fiyat] = MODELLER[(i * 3) % MODELLER.length]
    return {
      firma: FIRMALAR[i % FIRMALAR.length], marka, model, yil: String(bugun.getFullYear()), renk: RENKLER[i % RENKLER.length],
      // Sonuncusu Gelen Araçlar'a girmiş bir araç.
      sasi: i === 5 ? araclar[0]?.sasi : i === 4 ? '' : `${wmi}TEST${2_000_000_101 + i * 37}`,
      fatura: i === 3 ? 0 : fiyat, cikisUlke: 'Almanya', tahminiGelis: tarihYaz(gunEkle(bugun, gun)),
      gonderici: 'ÖRNEK AUTOHAUS GMBH', gtip: '870323199000', durum: i % 3 === 1 ? 'GÜMRÜKTE' : 'YOLDA',
      not: i % 2 ? '' : 'Örnek not: Tır planı netleşince tahmini tarih güncellenecek.', eklenmeTarihi: tarihYaz(gunEkle(bugun, -9 - i)),
      kaynak: 'ornek', evrakLink: 'https://drive.google.com/drive/folders/ORNEK_KLASOR',
      ...(i % 2 === 0 && { taslak: true, gondericiEori: 'DE0000000', tseSablon: { 'tse-motorGucu': '150', 'tse-yakitTuru': 'Benzin' } }),
    }
  })
}

export function ornekCari(bugun: Date, araclar: Arac[]): Record<string, CariHareket[]> {
  const tarih = (gun: number) => tarihYaz(gunEkle(bugun, -gun))
  const on = (gun: number, g: number, t: number): CariHareket => ({
    tarih: tarih(gun), aciklama: 'Tahsilat - Örnek havale', sasi: '', gumrukBedeli: g, tseBedeli: t, tur: 'borc', isTahsilat: true, odendi: false,
  })
  return Object.fromEntries(FIRMALAR.map((firma, f) => {
    const borclar = araclar.filter((d) => d.firma === firma).map((d, i): CariHareket => ({
      tarih: d.tarih as string, aciklama: `${d.marka} ${d.model}`, sasi: d.sasi, gumrukBedeli: i % 6 === 5 ? 0 : 1_750, tseBedeli: i % 2 ? 12_000 : 0,
      tur: 'alacak', odendi: f === 3 || i % 3 === 1,
    }))
    return [firma, f === 1 ? [on(2, -40_000, 0), ...borclar] : f === 2 ? [{ tarih: tarih(4), aciklama: 'Eski biçim kayıt', tutar: 500, birim: 'USD', tur: 'alacak' }, ...borclar] : borclar]
  }))
}

export function ornekFirmalar(yonetici: boolean): { firmaAdlari: string[] | null; firmaMeta: Record<string, FirmaMeta> | null } {
  if (!yonetici) return { firmaAdlari: null, firmaMeta: null }
  return {
    firmaAdlari: [...FIRMALAR, 'ARŞİV ÖRNEĞİ'],
    firmaMeta: { [FIRMALAR[0]]: { vergiNo: '0000000000' }, [FIRMALAR[3]]: { tcNo: '00000000000' }, 'ARŞİV ÖRNEĞİ': { isArchived: true } },
  }
}

/** `gtip/87` tablosunun biçimi; metinler uydurma kısaltmalardır. */
export const ORNEK_GTIP_TARIFESI = [
  { gtip: '8701.10.00.00.00', tanim: 'Traktörler: - Tek akslı traktörler' },
  { gtip: '8703.23', tanim: '- - - - Diğerleri : - - Silindir hacmi 1500-3000 cm3:' },
  { gtip: '8703.23.19.11.00', tanim: '- - - - - Binek otomobilleri: - - - - - - 1500-1600 cm3' },
  { gtip: '8703.23.19.90.00', tanim: '- - - - - Diğerleri' },
  { gtip: '8703.60', tanim: 'Hem içten yanmalı hem elektrik motorlu, harici şarj edilen taşıtlar' },
  { gtip: '8703.60.10.00.00', tanim: 'şarj edilenler) - - Yeni olanlar' },
]

