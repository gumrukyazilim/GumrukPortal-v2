// Drive küçük resmi: tarayıcıda Google oturumu yoksa apps-script/onizleme.gs üzerinden alınır.
// Betik, portal girişini ve dosyanın arşiv klasöründe olduğunu denetler; yalnız okur.

/** Betik yayınlanınca "Web uygulaması" adresi buraya yazılır. */
const ONIZLEME_URL = 'https://script.google.com/macros/s/AKfycbx09UTr3I2-EVvL8EvBQC7S7opR8U3EGPl8K-OzYMH8L5WNZpZdSebGx0nwL5IvOr7QGg/exec'
const HAZIR = !ONIZLEME_URL.includes('BEKLENIYOR')
/** Aynı anda en çok bu kadar istek; Apps Script'i boğmasın. */
const SINIR = 4

export interface KucukResim { tip: string; veri: string }

const bellek = new Map<string, Promise<KucukResim | null>>()
const bekleyen: (() => void)[] = []
let calisan = 0

async function getir(id: string, en: number): Promise<KucukResim | null> {
  // Ekranda açılan büyük resim, listedeki küçük resimlerin önüne geçer.
  if (calisan >= SINIR) await new Promise<void>((devam) => (en > 300 ? bekleyen.unshift(devam) : bekleyen.push(devam)))
  else calisan++
  try {
    const { auth } = await import('./firebase-oku')
    const token = await auth.currentUser?.getIdToken()
    if (!token) return null
    const r = await fetch(ONIZLEME_URL, { method: 'POST', body: JSON.stringify({ token, id, en }) })
    const c = (await r.json()) as { ok?: boolean; tip?: string; veri?: string }
    return c.ok && /^[a-z]+$/.test(c.tip ?? '') && /^[A-Za-z0-9+/=]+$/.test(c.veri ?? '') ? { tip: c.tip!, veri: c.veri! } : null
  } catch {
    return null
  } finally {
    const sira = bekleyen.shift()
    if (sira) sira()
    else calisan--
  }
}

export function kucukResim(id: string, en: number): Promise<KucukResim | null> {
  if (!HAZIR) return Promise.resolve(null)
  const anahtar = `${id}:${en}`
  let s = bellek.get(anahtar)
  if (!s) {
    s = getir(id, en).then((r) => {
      // Alınamayan bir sonraki açılışta yeniden denenir.
      if (!r) bellek.delete(anahtar)
      return r
    })
    bellek.set(anahtar, s)
  }
  return s
}
