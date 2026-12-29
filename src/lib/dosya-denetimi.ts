/** Seçilen dosyaların yerel denetimi. Dosya içeriği okunmaz, hiçbir yere gönderilmez. */
export const EN_BUYUK_MB = 20
const TURLER = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'xls', 'xlsx']
const RESIMLER = ['jpg', 'jpeg', 'png', 'heic']
/** Adlar portalın "Evrak Tarama" listesindeki gibi; eşleştirme Türkçe harflerden arındırılmış ada yapılır. */
const EVRAK: [RegExp, string][] = [
  [/coc|conformity|uygunluk/, 'COC'], [/ordino/, 'ORDİNO'], [/cmr/, 'CMR'], [/(^|[^a-z])t1([^0-9]|$)/, 'T1'],
  [/beyanname/, 'BEYANNAME'], [/fatura|invoice|rechnung/, 'FATURA'], [/ihraca+t/, 'İHRACAAT'], [/atr/, 'ATR'],
  [/(^|[^a-z])sure([^a-z]|$)/, 'SÜRE'],
]
const sade = (s: string) => s.replace(/[İI]/g, 'i').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')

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
    const tur = EVRAK.find(([r]) => r.test(sade(name)))?.[1] ?? (RESIMLER.includes(uzanti) ? 'FOTO' : 'EVRAK')
    const sira = (sayac.get(`${tur}.${uzanti}`) ?? 0) + 1
    sayac.set(`${tur}.${uzanti}`, sira)
    return { ad: name, onerilenAd: `${tur}_${sasi}${sira > 1 ? `_${sira}` : ''}.${uzanti}`, mb: size / 1024 / 1024, sorunlar }
  })
}
