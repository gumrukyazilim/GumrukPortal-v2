/**
 * Faz 3B: cari karta hareket ekleme ve geri alma. Satır biçimi portaldakiyle aynıdır
 * (_hareketKaydetYeni ve _thKaydet); tek ek, satırı sonradan tanımaya yarayan `v2Id`.
 * Portal satırlara kimlik vermediği ve listeyi başa eklediği için sıra numarasıyla işlem yapılmaz.
 */
import { bedeller, type Tutar } from './cari'
import { tarihOku, tarihYaz } from './bicim'
import type { Depo, Kim } from './duzenle'
import type { AracSatiri } from './arac'
import type { CariHareket, FirmaMeta } from './tipler'

export type CariSatir = CariHareket & { v2Id?: string }

export interface CariGiris {
  tur: 'borc' | 'tahsilat'
  /** Gümrük hizmeti, € */
  g: number
  /** TSE hizmeti, ₺ */
  t: number
  /** Borçta araç adı ya da elle açıklama; tahsilatta ödeme şekli. */
  aciklama: string
  sasi: string
}

export interface CariKaydi {
  firma: string
  t: number
  kim: string
  durum: 'basladi' | 'tamam' | 'iptal'
  v2Id: string
  satir: CariSatir
  geriAlinan?: string
}

export const cariFirmaUygun = (firma: string) => !!firma && !/[/.#$[\]]/.test(firma)
export const cariYoluUygun = (yol: string) => yol.startsWith('cariData/') && cariFirmaUygun(yol.slice(9))

const tutarUygun = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10_000_000 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6

export function girisHatasi(g: CariGiris): string | null {
  if (!tutarUygun(g.g) || !tutarUygun(g.t)) return 'Tutar geçersiz.'
  if (!g.g && !g.t) return 'Tutar girin.'
  if (g.tur === 'tahsilat' && g.g && g.t) return 'Tahsilat tek para biriminde girilir.'
  if (g.tur === 'borc' && !g.aciklama.trim()) return 'Araç seçin ya da açıklama yazın.'
  if (g.aciklama.length > 200) return 'Açıklama çok uzun.'
  return null
}

export function satirKur(g: CariGiris, v2Id: string, bugun: Date): CariSatir {
  const hata = girisHatasi(g)
  if (hata) throw new Error(hata)
  const tarih = tarihYaz(bugun)
  if (g.tur === 'borc') {
    return {
      tarih, aciklama: g.aciklama.trim(), sasi: g.sasi.trim().toUpperCase(),
      gumrukBedeli: g.g, tseBedeli: g.t, tur: 'alacak', v2Id,
    }
  }
  return {
    tarih, aciklama: `Tahsilat - ${g.aciklama.trim() || 'Tahsilat'}`, sasi: '',
    gumrukBedeli: g.g ? -g.g : 0, tseBedeli: g.t ? -g.t : 0, tur: 'borc', isTahsilat: true, odendi: false, v2Id,
  }
}

/** Kartın güncel bakiyesi: kapanmamış satırların toplamı. */
export const bakiye = (liste: (CariHareket | null)[]): Tutar =>
  liste.reduce<Tutar>((a, h) => {
    if (!h || h.odendi === true) return a
    const b = bedeller(h)
    return { g: a.g + b.g, t: a.t + b.t }
  }, { g: 0, t: 0 })

/** Daha önce girilmiş olabilecek benzer satır. */
export function benzerSatir(liste: (CariHareket | null)[], yeni: CariSatir, bugun: Date): CariHareket | null {
  const y = bedeller(yeni)
  const sasi = String(yeni.sasi ?? '')
  return liste.find((h) => {
    if (!h) return false
    const b = bedeller(h)
    if (yeni.isTahsilat) {
      const gunu = tarihOku(h.tarih)
      return h.isTahsilat === true && b.g === y.g && b.t === y.t && !!gunu && bugun.getTime() - gunu.getTime() <= 7 * 864e5
    }
    if (h.isTahsilat) return false
    if (sasi) return String(h.sasi ?? '').trim().toUpperCase() === sasi && ((y.g > 0 && b.g !== 0) || (y.t > 0 && b.t !== 0))
    return h.aciklama === yeni.aciklama && h.tarih === yeni.tarih && b.g === y.g && b.t === y.t
  }) ?? null
}

/** Anahtar sırasından bağımsız karşılaştırma. */
const sade = (x: unknown): string =>
  JSON.stringify(x, (_, v: unknown) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)) ?? 'null'
export const ayniSatir = (a: unknown, b: unknown) => sade(a) === sade(b)

/** Son savunma: yazılacak liste, sunucudakinden tam bir satır fazla ya da eksik olmalı; gerisi birebir aynı. */
export function listeFarkiUygun(eski: unknown, yeni: unknown): boolean {
  // Olmayan kart yalnız v2 satırıyla açılabilir (yeni kayıt; portaldaki otomatikCariEkle).
  if (eski === null || eski === undefined) return Array.isArray(yeni) && yeni.length === 1 && (yeni[0] as CariSatir | null)?.v2Id !== undefined
  if (!Array.isArray(eski) || !Array.isArray(yeni) || Math.abs(eski.length - yeni.length) !== 1) return false
  const [kisa, uzun] = eski.length < yeni.length ? [eski, yeni] : [yeni, eski]
  let i = 0
  while (i < kisa.length && ayniSatir(kisa[i], uzun[i])) i++
  return (uzun[i] as CariSatir | null)?.v2Id !== undefined && kisa.slice(i).every((x, j) => ayniSatir(x, uzun[i + 1 + j]))
}

const benzerHatasi = 'Bu kartta benzer bir hareket var.'
export class BenzerHareket extends Error {
  satir: CariHareket
  constructor(satir: CariHareket) {
    super(benzerHatasi)
    this.satir = satir
  }
}

async function islemYap(
  depo: Depo, firma: string, kayit: CariKaydi, kayitNo: string,
  degistir: (liste: (CariSatir | null)[]) => (CariSatir | null)[] | undefined,
) {
  // Önce günlük: yazma yarıda kalsa bile ne yapılmak istendiği elde kalır.
  await depo.guncelle({ [`v2CariKayit/${kayitNo}`]: kayit })
  let sebep: unknown = null
  const yazildi = await depo.listeIslem(`cariData/${firma}`, (m) => {
    // Boş önbellekte null dönülür ki sunucuya sorulsun.
    if (m === null || m === undefined) return null
    sebep = null
    if (!Array.isArray(m)) { sebep = new Error('Cari kartın yapısı beklenenden farklı; portaldan işlem yapın.'); return undefined }
    try {
      return degistir(m as (CariSatir | null)[])
    } catch (e) {
      sebep = e
      return undefined
    }
  })
  if (!yazildi) {
    await depo.guncelle({ [`v2CariKayit/${kayitNo}/durum`]: 'iptal' })
    throw sebep ?? new Error('Cari kart bulunamadı ya da bu arada değişti; hiçbir şey yazılmadı.')
  }
  // `_meta`: portalda açık kalmış eski bir sekme kaydederken çakışma uyarısı versin.
  await depo.guncelle({ _meta: { updatedAt: kayit.t, device: 'v2-web' }, [`v2CariKayit/${kayitNo}/durum`]: 'tamam' })
}

async function kartOku(depo: Depo, firma: string) {
  if (!cariFirmaUygun(firma)) throw new Error('Bu firma adıyla yazılamıyor; portaldan işlem yapın.')
  const liste = await depo.oku(`cariData/${firma}`)
  if (!Array.isArray(liste) || !liste.length) throw new Error('Cari kart bulunamadı; portaldan açın.')
  return liste as (CariSatir | null)[]
}

/** Portaldaki araç listesi: aynı vergi/TC numaralı firmaların araçları; yoksa firma adı eşleşenler. */
export function firmaAraclari(firma: string, araclar: AracSatiri[], meta: Record<string, FirmaMeta> | null): AracSatiri[] {
  const no = (f: unknown) => String(meta?.[String(f ?? '')]?.vergiNo || meta?.[String(f ?? '')]?.tcNo || '').trim()
  const tekil = (liste: AracSatiri[]) => [...new Map(liste.map((s) => [String(s.arac.sasi), s])).values()]
  const sasili = araclar.filter((s) => s.arac.sasi)
  const ayniNo = no(firma) ? sasili.filter((s) => no(s.arac.firma) === no(firma)) : []
  return tekil(ayniNo.length ? ayniNo : sasili.filter((s) => String(s.arac.firma ?? '').toUpperCase() === firma.toUpperCase()))
}

/** `v2Id` onay istenirken bir kez üretilir; tekrar denemek ikinci satır yazmaz. */
export async function hareketEkle(
  depo: Depo, { firma, giris, v2Id, yineDe }: { firma: string; giris: CariGiris; v2Id: string; yineDe: boolean },
  { kim, simdi, kayitNo }: Kim,
) {
  const bugun = new Date(simdi)
  bugun.setHours(0, 0, 0, 0)
  const satir = satirKur(giris, v2Id, bugun)
  const varMi = (liste: (CariSatir | null)[]) => liste.some((h) => h?.v2Id === v2Id)
  const denetle = (liste: (CariSatir | null)[]) => {
    const benzer = yineDe ? null : benzerSatir(liste, satir, bugun)
    if (benzer) throw new BenzerHareket(benzer)
  }
  const liste = await kartOku(depo, firma)
  if (varMi(liste)) {
    // Satır yazılmış ama son adım yarıda kalmış olabilir: uyarı işaretini ve günlüğü tamamla.
    const gunluk = ((await depo.oku('v2CariKayit')) ?? {}) as Record<string, CariKaydi>
    const yarim = Object.entries(gunluk).filter(([, k]) => k.v2Id === v2Id && !k.geriAlinan && k.durum === 'basladi')
    if (yarim.length) {
      await depo.guncelle({
        _meta: { updatedAt: simdi, device: 'v2-web' },
        ...Object.fromEntries(yarim.map(([id]) => [`v2CariKayit/${id}/durum`, 'tamam'])),
      })
    }
    return
  }
  denetle(liste)
  await islemYap(depo, firma, { firma, t: simdi, kim, durum: 'basladi', v2Id, satir }, kayitNo, (m) => {
    if (varMi(m)) return undefined
    denetle(m)
    return [satir, ...m]
  })
}

/** v2'nin eklediği satırı, hiç değişmemişse çıkarır. */
export async function hareketGeriAl(depo: Depo, id: string, { kim, simdi, kayitNo }: Kim) {
  const k = (await depo.oku(`v2CariKayit/${id}`)) as CariKaydi | null
  if (!k || k.geriAlinan) throw new Error('Geri alınacak kayıt bulunamadı.')
  const degisti = 'Bu hareket portalda kapatılmış ya da değiştirilmiş; portaldan düzeltin.'
  const bul = (liste: (CariSatir | null)[]) => {
    const i = liste.findIndex((h) => h?.v2Id === k.v2Id)
    if (i < 0) throw new Error('Bu hareket kartta yok; zaten silinmiş ya da portalda düzenlenmiş.')
    if (!ayniSatir(liste[i], k.satir)) throw new Error(degisti)
    return i
  }
  bul(await kartOku(depo, k.firma))
  await islemYap(
    depo, k.firma, { firma: k.firma, t: simdi, kim, durum: 'basladi', v2Id: k.v2Id, satir: k.satir, geriAlinan: id }, kayitNo,
    (m) => {
      const i = bul(m)
      return [...m.slice(0, i), ...m.slice(i + 1)]
    },
  )
}
