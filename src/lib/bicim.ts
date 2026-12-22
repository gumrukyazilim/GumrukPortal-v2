// Tarih ve sayı okuma/gösterme. Tarih kuralları mevcut portaldaki
// fixExcelDate, parseTRDate, addDays ve diffDaysSigned ile aynıdır.

const GUN_MS = 86_400_000
const iki = (n: number) => String(n).padStart(2, '0')

export function tarihYaz(d: Date | null | undefined): string {
  if (!d || Number.isNaN(d.getTime())) return ''
  return `${iki(d.getDate())}.${iki(d.getMonth() + 1)}.${d.getFullYear()}`
}

/** GG.AA.YYYY, YYYY-AA-GG, ISO zaman damgası ve Excel seri numarasını okur. */
export function tarihOku(ham: unknown): Date | null {
  if (ham === null || ham === undefined || ham === '') return null
  const sayi = Number(ham)
  if (!Number.isNaN(sayi) && sayi > 30_000) {
    const d = new Date((sayi - 25_569) * GUN_MS)
    return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  }
  const s = String(ham).trim()
  if (s.includes('T')) {
    const d = new Date(s)
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate())
  }
  const p = s.split(/[.\-/]/)
  if (s.length < 8 || p.length !== 3) return null
  const [a, b, c] = p.map((x) => parseInt(x, 10))
  const [yil, ay, gun] = p[0].length === 4 ? [a, b, c] : [c < 100 ? c + 2000 : c, b, a]
  const d = new Date(yil, ay - 1, gun)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Kayıttaki tarihi GG.AA.YYYY gösterir; okunamayan metni olduğu gibi bırakır. */
export function tarihGoster(ham: unknown): string {
  const d = tarihOku(ham)
  if (d) return tarihYaz(d)
  return ham === null || ham === undefined ? '' : String(ham).trim()
}

export function gunEkle(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

export function gunFarki(a: Date, b: Date): number {
  return Math.round(
    (Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) -
      Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) /
      GUN_MS,
  )
}

/**
 * Kayıtlarda "166.119", "38.500,00", "38500.5" ve sayı türü bir arada bulunur.
 * Son ayraçtan sonra 1-2 hane varsa ondalık, aksi halde binlik sayılır
 * (portaldaki bkTutarNormalize kuralı).
 */
export function sayiOku(ham: unknown): number | null {
  if (typeof ham === 'number') return Number.isFinite(ham) ? ham : null
  let s = String(ham ?? '').replace(/[^\d.,-]/g, '')
  if (!/\d/.test(s)) return null
  const nokta = s.lastIndexOf('.')
  const virgul = s.lastIndexOf(',')
  if (nokta > -1 && virgul > -1) {
    s = virgul > nokta ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (virgul > -1) {
    s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '')
  } else if (nokta > -1 && !/^-?\d+\.\d{1,2}$/.test(s)) {
    s = s.replace(/\./g, '')
  }
  const n = parseFloat(s)
  return Number.isNaN(n) ? null : n
}

export function paraYaz(ham: unknown, birim: '€' | '₺', kurus = false): string {
  const n = sayiOku(ham)
  if (n === null) return '—'
  const hane = kurus ? 2 : 0
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: hane, maximumFractionDigits: hane })} ${birim}`
}

/** Map.groupBy'ın eski tarayıcılarda da çalışan karşılığı. */
export function grupla<T>(liste: T[], anahtar: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of liste) {
    const k = anahtar(x)
    const grup = m.get(k)
    if (grup) grup.push(x)
    else m.set(k, [x])
  }
  return m
}

/** Arama için: Türkçe harfleri ve i/ı ayrımını yok sayar. */
export function aramaMetni(s: unknown): string {
  return String(s ?? '')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function eslesir(metin: string, sorgu: string): boolean {
  const m = aramaMetni(metin)
  return aramaMetni(sorgu)
    .split(/\s+/)
    .filter(Boolean)
    .every((k) => m.includes(k))
}

export function guvenliLink(url: unknown): string | null {
  const s = String(url ?? '').trim()
  return /^https?:\/\//i.test(s) ? s : null
}

/** Boşluk, tire ve görünmeyen karakterleri atar; şasi no'nun kopyalanacak hâli. */
export const sasiTemizle = (ham: string) => ham.replace(/[^A-Za-z0-9]/g, '').toUpperCase()

/**
 * Kıymet alanı tutar yerine "K.YOK", "K.VERMEDİ", "iade" gibi bir açıklama da taşıyabilir.
 * Rakamsız metin olduğu gibi, sıfır "—", boş alan '' döner.
 */
export function kiymetGoster(ham: unknown): string {
  const n = sayiOku(ham)
  if (n === null) return String(ham ?? '').trim()
  return n === 0 ? '—' : paraYaz(n, '€')
}
