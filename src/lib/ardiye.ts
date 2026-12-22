import { paraYaz, tarihGoster, tarihYaz } from './bicim'
import type { Arac } from './tipler'

/** Açık ardiye günlük ücretleri: 1-20, 21-50, 51-80, 81+ gün. */
export type AcikTarife = [number, number, number, number]
export type Tarifeler = Record<string, { acik?: number[] }>

export const YEDEK_TARIFE: Tarifeler = { '2026': { acik: [145, 725, 1160, 1450] } }

export function acikTarife(tarifeler: Tarifeler, yil: number): AcikTarife {
  const yillar = Object.keys(tarifeler).map(Number).filter((y) => !Number.isNaN(y)).sort((a, b) => a - b)
  const sec = yillar.filter((y) => y <= yil).pop() ?? yillar[0]
  const acik = tarifeler[String(sec)]?.acik
  return (acik?.length === 4 ? acik : YEDEK_TARIFE['2026'].acik) as AcikTarife
}

export function ardiyeTutari(gun: number, [a, b, c, d]: AcikTarife): number {
  if (gun <= 0) return 0
  if (gun <= 20) return gun * a
  if (gun <= 50) return 20 * a + (gun - 20) * b
  if (gun <= 80) return 20 * a + 30 * b + (gun - 50) * c
  return 20 * a + 30 * b + 30 * c + (gun - 80) * d
}

export type Kademe = 0 | 1 | 2 | 3 | 4

/** Ücret kademesi. Sınırlar tarifeyle aynı: 21, 51 ve 81. günde ücret sıçrar. */
export function kademeBul(gun: number): Kademe {
  if (gun <= 0) return 0
  if (gun <= 20) return 1
  if (gun <= 50) return 2
  if (gun <= 80) return 3
  return 4
}

export const KADEME_ARALIK: Record<Kademe, string> = {
  0: '—',
  1: '1–20 gün',
  2: '21–50 gün',
  3: '51–80 gün',
  4: '81+ gün',
}

/** Bir sonraki ücret artışına kalan gün; son kademede null. */
export function sicramayaKalan(gun: number): number | null {
  const sinir = [21, 51, 81].find((s) => gun < s)
  return gun > 0 && sinir ? sinir - gun : null
}

export interface ArdiyeBandi {
  etiket: string
  gun: number
  birim: number
  tutar: number
}

/** Geçen günün kademelere dağılımı; gün düşmeyen kademe listelenmez. */
export function ardiyeKirilimi(gun: number, tarife: AcikTarife): ArdiyeBandi[] {
  const gunler = [Math.min(20, gun), Math.min(30, gun - 20), Math.min(30, gun - 50), gun - 80]
  return gunler
    .map((g, i) => ({ etiket: KADEME_ARALIK[(i + 1) as Kademe], gun: g, birim: tarife[i], tutar: g * tarife[i] }))
    .filter((b) => b.gun > 0)
}

/** Kopyalanan ve yazdırılan ardiye özeti. */
export function ardiyeMetni(d: Arac, gun: number, tarife: AcikTarife, bugun: Date, tarifeYedek: boolean): string {
  const tl = (n: number) => paraYaz(n, '₺')
  return [
    `ARDİYE ÖZETİ (${tarihYaz(bugun)})`,
    '',
    `Firma: ${d.firma || '-'}`,
    `Araç: ${[d.marka, d.model, d.yil && `(${d.yil})`].filter(Boolean).join(' ') || '-'}`,
    `Şasi No: ${d.sasi || '-'}`,
    `Geliş Tarihi: ${tarihGoster(d.tarih) || '-'}`,
    `Geçen Gün: ${gun}`,
    '',
    ...ardiyeKirilimi(gun, tarife).map((b) => `${b.etiket}: ${b.gun} gün × ${tl(b.birim)} = ${tl(b.tutar)}`),
    `TOPLAM ARDİYE: ${tl(ardiyeTutari(gun, tarife))}`,
    '',
    'Giriş-çıkış, yükleme ve KDV dahil değildir.',
    ...(tarifeYedek ? ['Güncel tarife okunamadı; 2026 yedek tarifesiyle hesaplandı.'] : []),
  ].join('\n')
}
