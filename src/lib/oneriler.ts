/** Yazarken öneri listeleri: marka, gönderici ve firma. Yalnız ekrandaki seçim içindir; hiçbir şey yazmaz. */

export interface Aday {
  /** Seçilince alana yazılan metin. */
  deger: string
  /** Araç kayıtlarında kaç kez geçtiği. */
  sayi: number
}

export interface Gonderen { id?: string; ad?: string }

/** Arama için: büyük/küçük harf, İ/I ve aksan farkı sayılmaz. */
export const sade = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().trim()

/** Baştan eşleşenler önce, sonra sık kullanılanlar. */
export function oneriler(adaylar: Aday[], arama: string, sinir = 30): Aday[] {
  const q = sade(arama)
  return adaylar
    .map((a) => ({ a, yer: sade(a.deger).indexOf(q) }))
    .filter((x) => x.yer >= 0)
    .sort((x, y) => Number(x.yer > 0) - Number(y.yer > 0) || y.a.sayi - x.a.sayi || x.a.deger.localeCompare(y.a.deger, 'tr'))
    .slice(0, sinir)
    .map((x) => x.a)
}

const metin = (x: unknown) => String(x ?? '').trim()
const anlamli = (s: string) => /[\p{L}\p{N}]/u.test(s)

/** Sabit listedeki yazım korunur; kayıtlarda olup listede olmayanlar eklenir. */
export function sayilanAdaylar(liste: string[], kayitli: unknown[]): Aday[] {
  const m = new Map<string, Aday>()
  // Aksan farkı yalnız aramada sayılmaz: "ŞAMNU" ile "SAMNU" ayrı adlardır.
  for (const ad of liste) if (anlamli(ad)) m.set(ad, { deger: ad, sayi: 0 })
  const yakin = new Map<string, Aday>()
  for (const a of m.values()) if (!yakin.has(sade(a.deger))) yakin.set(sade(a.deger), a)
  for (const ham of kayitli) {
    const ad = metin(ham)
    if (!anlamli(ad)) continue
    const a = m.get(ad) ?? yakin.get(sade(ad))
    if (a) a.sayi++
    else {
      // Portal ve kayıt kuralı gibi toUpperCase: "Mini" → "MINI".
      const yeni = { deger: ad.toUpperCase(), sayi: 1 }
      m.set(yeni.deger, yeni)
      yakin.set(sade(ad), yeni)
    }
  }
  return [...m.values()]
}

/** "21DE000666122 - AG AUTOMOBILE" → kod ve ad. Kod en az 10 karakter ve çoğu rakamdır. */
export function ayir(s: string): { id: string; ad: string } {
  const m = s.match(/^([A-Z0-9]{10,})\s*[-–—]\s*(.+)$/i)
  return m && m[1].replace(/\D/g, '').length >= 6 ? { id: m[1].toUpperCase(), ad: m[2].trim() } : { id: '', ad: s }
}

/**
 * Portaldaki gibi "KOD - AD" yazılır (beyanname kartı kodu bu metinden okur).
 * Kodu olanlar koda göre, olmayanlar ada göre tekilleşir; aynı ad farklı kodla ayrı kalır.
 */
export function gondericiAdaylari(listeler: Gonderen[], kayitli: unknown[]): Aday[] {
  const kodlu = new Map<string, Aday>()
  const adli = new Map<string, Aday>()
  const ekle = (id: string, ad: string, sayi: number) => {
    if (!anlamli(ad)) return
    const ayni = id ? kodlu.get(id) : adli.get(sade(ad))
    if (ayni) {
      ayni.sayi += sayi
      return
    }
    const a = { deger: id ? `${id} - ${ad}` : ad, sayi }
    if (id) kodlu.set(id, a)
    if (!adli.has(sade(ad))) adli.set(sade(ad), a)
  }
  for (const g of listeler) ekle(metin(g?.id).toUpperCase(), metin(g?.ad), 0)
  const ayrik = kayitli.map(metin).filter(Boolean).map(ayir)
  // Önce kodlular: adla yazılmış eski kayıtlar sonra kodlu satıra sayılır.
  for (const g of [...ayrik.filter((x) => x.id), ...ayrik.filter((x) => !x.id)]) ekle(g.id, g.ad, 1)
  return [...new Set([...kodlu.values(), ...adli.values()])]
}
