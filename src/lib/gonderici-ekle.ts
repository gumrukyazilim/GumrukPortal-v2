/**
 * Listede olmayan göndericiyi ekleme ve geri alma. Portaldaki confirmAddGonderici ile aynı yapı:
 * `ekGonderici` dizisinin başına `{id, ad}`, ikisi de toUpperCase. Dizi hep bütün yazılır
 * (portal `ekGonderici.forEach` çağırır; nesneye dönmemeli).
 */
import type { Depo, DegisiklikKaydi, Kim } from './duzenle'
import { ayir, type Gonderen } from './oneriler'

export const GONDERICI_GUNLUK_YOLU = 'gondericiEkle'

export interface GondericiGiris { ad: string; id: string }

/** "ID - AD" metninden kodun geri okunabildiği biçim (oneriler.ts `ayir`). */
const idUygun = (id: string) => /^[A-Z0-9]{10,20}$/.test(id) && id.replace(/\D/g, '').length >= 6
/** Portalın beyanname kartı kodu yalnız bu biçimde tanır; uymayan ID engellenmez, uyarılır. */
export const kartTanir = (id: string) => /^\d{2}[A-Z]{2}\d{7,12}$/.test(idDuzelt(id))
export const idGecerli = (ham: string) => idUygun(idDuzelt(ham))

export const idDuzelt = (ham: string) => ham.replace(/\s+/g, '').toUpperCase()
const adDuzelt = (ham: string) => ham.replace(/\s+/g, ' ').trim().toUpperCase()
/** Gösterim ve alan metni: "ID - AD". */
export const gondericiMetni = (g: Gonderen) => `${g.id} - ${g.ad}`

const idAyni = (a: unknown, b: string) => String(a ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') === b

export const mukerrerGonderici = (id: string, listeler: Gonderen[]) => {
  const aranan = idDuzelt(id)
  return aranan ? listeler.find((g) => idAyni(g?.id, aranan)) : undefined
}

export function gondericiHatasi(g: GondericiGiris): string | null {
  const ad = adDuzelt(g.ad)
  if (!ad || !idDuzelt(g.id)) return 'Firma adı ve firma ID zorunlu.'
  if (!/[\p{L}\p{N}]/u.test(ad)) return 'Firma adı geçersiz.'
  if (ayir(ad).id) return 'Firma adına ID yazmayın; ID ayrı alana girilir.'
  if (ad.length > 150) return 'Firma adı çok uzun.'
  if (!idGecerli(g.id)) return 'Firma ID 10-20 harf/rakam olmalı, en az 6 rakam içermeli. Örnek: 21DE000666122'
  return null
}

export const gondericiListesi = (ham: unknown): Gonderen[] =>
  (ham && typeof ham === 'object' ? (Object.values(ham) as (Gonderen | null)[]) : []).filter((x): x is Gonderen => !!x)

const imza = (x: Gonderen) => JSON.stringify(Object.entries(x).sort())

/** Yalnız başa tek {id, ad} eklenir ya da tek kayıt çıkarılır; diğerleri birebir ve aynı sırada kalır. */
export function gondericiFarkiUygun(mevcut: unknown, yeni: unknown): boolean {
  if (!Array.isArray(yeni)) return false
  const a = gondericiListesi(mevcut).map(imza)
  const b = (yeni as Gonderen[]).map(imza)
  const ayni = (x: string[], y: string[]) => x.length === y.length && x.every((v, i) => v === y[i])
  if (b.length === a.length + 1) {
    const g = (yeni as Gonderen[])[0]
    return Object.keys(g).sort().join() === 'ad,id' && idUygun(String(g.id)) && !!g.ad && ayni(a, b.slice(1))
  }
  if (b.length !== a.length - 1) return false
  let i = 0
  while (i < b.length && a[i] === b[i]) i++
  return ayni(a.slice(i + 1), b.slice(i))
}

export class MukerrerGonderici extends Error {
  kayit: Gonderen
  constructor(kayit: Gonderen) {
    super(`Bu ID zaten kayıtlı: ${gondericiMetni(kayit)}`)
    this.kayit = kayit
  }
}

const meta = (simdi: number) => ({ updatedAt: simdi, device: 'v2-web' })

const gunlukKur = ({ kim, simdi }: Kim, satir: Gonderen, geriAlinan?: string): DegisiklikKaydi => ({
  sasi: '', t: simdi, kim, durum: 'basladi',
  degisen: [{ yol: GONDERICI_GUNLUK_YOLU, eski: geriAlinan ? gondericiMetni(satir) : null, yeni: geriAlinan ? null : gondericiMetni(satir) }],
  gonderici: { id: String(satir.id), ad: String(satir.ad) },
  ...(geriAlinan ? { geriAlinan } : {}),
})

/** Eklenen göndericinin alan metnini ("ID - AD") döndürür. `gomulu`: koda gömülü sabit liste. */
export async function gondericiEkle(depo: Depo, giris: GondericiGiris, gomulu: Gonderen[], kim: Kim): Promise<string> {
  const hata = gondericiHatasi(giris)
  if (hata) throw new Error(hata)
  const satir = { id: idDuzelt(giris.id), ad: adDuzelt(giris.ad) }
  const bastan = mukerrerGonderici(satir.id, [...gondericiListesi(await depo.oku('ekGonderici')), ...gomulu])
  if (bastan) throw new MukerrerGonderici(bastan)
  await depo.guncelle({ [`v2Kayit/${kim.kayitNo}`]: gunlukKur(kim, satir) })
  let ayni: Gonderen | undefined
  // Denetim işlemin içinde de: portal veya başka cihaz araya girmiş olabilir.
  const yazildi = await depo.gondericiIslem((mevcut) => {
    const liste = gondericiListesi(mevcut)
    ayni = mukerrerGonderici(satir.id, liste)
    return ayni ? undefined : [satir, ...liste]
  }).catch(() => false)
  if (!yazildi) {
    await depo.guncelle({ [`v2Kayit/${kim.kayitNo}/durum`]: 'iptal' })
    if (ayni) throw new MukerrerGonderici(ayni)
    throw new Error('Gönderici yazılamadı; tekrar deneyin.')
  }
  await depo.guncelle({ _meta: meta(kim.simdi), [`v2Kayit/${kim.kayitNo}/durum`]: 'tamam' })
  return gondericiMetni(satir)
}

/** Yalnız eklenen kaydı listeden çıkarır; araç kayıtlarındaki gönderici metnine dokunmaz. */
export async function gondericiGeriAl(depo: Depo, id: string, kim: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  const satir = k?.gonderici
  if (!k || !satir || k.geriAlinan) throw new Error('Kayıt bulunamadı.')
  const yerler = (liste: Gonderen[]) => liste.flatMap((x, i) => (imza(x) === imza(satir) ? [i] : []))
  const yok = 'Gönderici sonradan değişmiş veya silinmiş; geri alınmadı.'
  if (yerler(gondericiListesi(await depo.oku('ekGonderici'))).length !== 1) throw new Error(yok)
  await depo.guncelle({ [`v2Kayit/${kim.kayitNo}`]: gunlukKur(kim, satir, id) })
  const yazildi = await depo.gondericiIslem((mevcut) => {
    if (mevcut === null || mevcut === undefined) return null
    const liste = gondericiListesi(mevcut)
    const yer = yerler(liste)
    return yer.length === 1 ? liste.filter((_, i) => i !== yer[0]) : undefined
  }).catch(() => false)
  if (!yazildi) {
    await depo.guncelle({ [`v2Kayit/${kim.kayitNo}/durum`]: 'iptal' })
    throw new Error(yok)
  }
  await depo.guncelle({ _meta: meta(kim.simdi), [`v2Kayit/${kim.kayitNo}/durum`]: 'tamam' })
}
