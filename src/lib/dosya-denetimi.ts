/** Seçilen dosyaların yerel denetimi. Dosya içeriği okunmaz, hiçbir yere gönderilmez. */
export const EN_BUYUK_MB = 20
const TURLER = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'xls', 'xlsx']
const RESIMLER = ['jpg', 'jpeg', 'png', 'heic']
const EVRAK: [RegExp, string][] = [
  [/coc|conformity|uygunluk/i, 'COC'], [/ordino/i, 'ORDINO'], [/cmr/i, 'CMR'], [/(^|[^a-z])t1([^0-9]|$)/i, 'T1'],
  [/fatura|invoice|rechnung/i, 'FATURA'], [/atr/i, 'ATR'],
]

export interface DosyaSonucu {
  ad: string
  onerilenAd: string
  mb: number
  sorunlar: string[]
}

export function dosyaDenetle(dosyalar: { name: string; size: number }[], sasi: string): DosyaSonucu[] {
  const gorulen = new Set<string>()
  const sayac = new Map<string, number>()
  return dosyalar.map(({ name, size }) => {
    const uzanti = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : ''
    const buyuk = name.toUpperCase()
    const sorunlar: string[] = []
    if (!TURLER.includes(uzanti)) sorunlar.push('Desteklenmeyen dosya türü.')
    if (!size) sorunlar.push('Dosya boş.')
    if (size > EN_BUYUK_MB * 1024 * 1024) sorunlar.push(`${EN_BUYUK_MB} MB sınırını aşıyor.`)
    const kimlik = `${buyuk}|${size}`
    if (gorulen.has(kimlik)) sorunlar.push('Aynı dosya iki kez seçilmiş.')
    gorulen.add(kimlik)
    if ((buyuk.match(/[A-HJ-NPR-Z0-9]{17}/g) ?? []).some((v) => /\d{4}/.test(v) && v !== sasi)) {
      sorunlar.push('Adında başka bir şasi numarası var.')
    }
    const tur = EVRAK.find(([r]) => r.test(name))?.[1] ?? (RESIMLER.includes(uzanti) ? 'FOTO' : 'EVRAK')
    const sira = (sayac.get(`${tur}.${uzanti}`) ?? 0) + 1
    sayac.set(`${tur}.${uzanti}`, sira)
    return { ad: name, onerilenAd: `${sasi}_${tur}${sira > 1 ? `_${sira}` : ''}.${uzanti}`, mb: size / 1024 / 1024, sorunlar }
  })
}
