/**
 * Dilekçe taslağının (düz metin) baskı blokları. Metin değiştirilmez: blokların `metin`leri
 * boş satırla birleştirilince girdi aynen geri gelir. Tanınmayan blok düz basılır.
 */
export type BlokTuru = 'tarih' | 'makam' | 'paragraf' | 'satirlar' | 'imza'
export interface Blok { tur: BlokTuru; metin: string }

const makamMi = (s: string) => !s.includes('\n') && s.length <= 90 && /\p{L}/u.test(s) && !s.includes(':') && s === s.toLocaleUpperCase('tr')

export function dilekceBloklari(metin: string): Blok[] {
  let govdeBasladi = false
  return metin.split('\n\n').map((b, i): Blok => {
    const s = b.trim()
    if (i === 0 && /^Tarih\s*:/.test(s) && !s.includes('\n')) return { tur: 'tarih', metin: b }
    if (!s) return { tur: 'satirlar', metin: b }
    const ilk = !govdeBasladi
    govdeBasladi = true
    if (ilk && makamMi(s)) return { tur: 'makam', metin: b }
    if (/^Saygılarımızla/i.test(s)) return { tur: 'imza', metin: b }
    return { tur: !s.includes('\n') && s.length > 80 && !/^konu\b/i.test(s) ? 'paragraf' : 'satirlar', metin: b }
  })
}

/** Portaldaki dilekceAntetliMi. */
export const antetliMi = (firma: unknown) =>
  String(firma ?? '').replace(/[Şş]/g, 'S').replace(/[İı]/g, 'I').toUpperCase().includes('SAMNU')

/** PDF olarak kaydederken önerilen dosya adı. */
export const dosyaAdiTemiz = (ad: string) => ad.replace(/[\\/:*?"<>|]+/g, ' ').trim().replace(/\s+/g, '_').slice(0, 120) || 'Dilekce'
