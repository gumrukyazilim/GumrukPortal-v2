/**
 * Kıymet listesi temizliği: satır silme, sınırlı alan düzeltme ve geri alma.
 * Satır sıra numarasıyla değil bütün içeriğiyle eşlenir; listede izinli tek fark dışında bir şey
 * değişiyorsa yazılmaz. Araç (`decl`) ve firma listeleri bu işlemden etkilenmez.
 */
import { sasiAnahtari, type DegisiklikKaydi, type Depo, type Kim } from './duzenle'

export type KiymetSatir = Record<string, unknown>

export interface KiymetIslemi {
  /** Silinecek satır. */
  sil?: KiymetSatir
  /** Yalnız `sasi` (baş/son boşluk), `tarih` ve `model` değişebilir. */
  degistir?: { eski: KiymetSatir; yeni: KiymetSatir }
}

export interface Oneri {
  id: string
  baslik: string
  ayrinti: string
  islem: KiymetIslemi
}

const DEGISEBILIR = ['sasi', 'tarih', 'model']
const metin = (v: unknown) => String(v ?? '').trim()
const nesne = (x: unknown): x is KiymetSatir => !!x && typeof x === 'object'
/** Alan sırasından bağımsız içerik anahtarı. */
export const satirAnahtari = (r: unknown) =>
  nesne(r) ? JSON.stringify(Object.keys(r).sort().map((k) => [k, r[k]])) : JSON.stringify(r ?? null)

function duzeltmeUygun(eski: unknown, yeni: unknown): boolean {
  if (!nesne(eski) || !nesne(yeni) || !metin(eski.sasi)) return false
  return [...new Set([...Object.keys(eski), ...Object.keys(yeni)])]
    .every((k) => eski[k] === yeni[k] || (DEGISEBILIR.includes(k) && (k !== 'sasi' || metin(eski[k]) === metin(yeni[k]))))
}

/** Yazma katmanının koruması: en çok bir satır silinir/geri eklenir ve en çok bir satır düzeltilir. */
export function kiymetFarkiUygun(eski: unknown, yeni: unknown): boolean {
  if (!Array.isArray(eski) || !Array.isArray(yeni) || Math.abs(eski.length - yeni.length) > 1) return false
  const [a, b] = [eski, yeni].map((l) => l.map(satirAnahtari))
  const uyan = (x: unknown[], xa: string[], y: unknown[], ya: string[], yon: boolean) => {
    let fark = 0
    for (let i = 0; i < xa.length; i++) {
      if (xa[i] === ya[i]) continue
      if (++fark > 1 || !(yon ? duzeltmeUygun(x[i], y[i]) : duzeltmeUygun(y[i], x[i]))) return false
    }
    return true
  }
  if (a.length === b.length) return uyan(eski, a, yeni, b, true)
  const kisaliyor = a.length > b.length
  const [uzun, uzunA, kisa, kisaA] = kisaliyor ? [eski, a, yeni, b] : [yeni, b, eski, a]
  return uzun.some((r, i) => nesne(r) && !!metin(r.sasi)
    && uyan(uzun.filter((_, j) => j !== i), uzunA.filter((_, j) => j !== i), kisa, kisaA, kisaliyor))
}

function yeri(liste: unknown[], satir: KiymetSatir): number {
  const a = satirAnahtari(satir)
  return liste.findIndex((r) => satirAnahtari(r) === a)
}

const DEGISTI = 'Kıymet listesi bu arada değişmiş; hiçbir şey yazılmadı. Sayfayı yenileyip tekrar deneyin.'

/** Yeni liste ve silinen satırın eski sırası. */
export function islemUygula(liste: unknown[], islem: KiymetIslemi): { yeni: unknown[]; sira: number } {
  const yeni = [...liste]
  if (islem.degistir) {
    const i = yeri(yeni, islem.degistir.eski)
    if (i < 0) throw new Error(DEGISTI)
    if (!duzeltmeUygun(islem.degistir.eski, islem.degistir.yeni)) throw new Error('Bu alan değiştirilemez.')
    yeni[i] = islem.degistir.yeni
  }
  let sira = -1
  if (islem.sil) {
    sira = yeri(yeni, islem.sil)
    if (sira < 0) throw new Error(DEGISTI)
    if (!metin(islem.sil.sasi)) throw new Error('Şasi numarası olmayan satır silinemez.')
    yeni.splice(sira, 1)
  }
  if (!islem.sil && !islem.degistir) throw new Error('Yapılacak işlem yok.')
  return { yeni, sira }
}

function tersUygula(liste: unknown[], iz: NonNullable<DegisiklikKaydi['kiymet']>): unknown[] {
  const yeni = [...liste]
  if (iz.degistir) {
    const i = yeri(yeni, iz.degistir.yeni)
    if (i < 0) throw new Error(DEGISTI)
    yeni[i] = iz.degistir.eski
  }
  if (iz.sil) {
    // Aynı satır zaten listedeyse geri ekleme mükerrer üretir.
    if (yeri(yeni, iz.sil.satir) >= 0) throw new Error('Bu satır listede zaten var.')
    yeni.splice(Math.min(iz.sil.sira, yeni.length), 0, iz.sil.satir)
  }
  return yeni
}

function ozet(islem: KiymetIslemi): { eski: string; yeni: string } {
  const d = islem.degistir
  const degisen = d ? DEGISEBILIR.filter((k) => d.eski[k] !== d.yeni[k]) : []
  const yaz = (r: KiymetSatir) => degisen.map((k) => `${k} "${String(r[k] ?? '')}"`).join(', ')
  const satir = (r: KiymetSatir) => [r.marka, r.model, r.tarih, r.durum].map(metin).filter(Boolean).join(' ')
  if (d && islem.sil) return { eski: `iki satır (${satir(d.eski)} + ${satir(islem.sil)})`, yeni: `tek satır (${satir(d.yeni)})` }
  if (d) return { eski: yaz(d.eski), yeni: yaz(d.yeni) }
  return { eski: `satır (${satir(islem.sil!)})`, yeni: 'silindi' }
}

async function yazListe(depo: Depo, kayitNo: string, gunluk: DegisiklikKaydi, fn: (liste: unknown[]) => unknown[]) {
  // Önce günlük: yazma yarıda kalsa bile eski satırlar elde kalır.
  await depo.guncelle({ [`v2Kayit/${kayitNo}`]: gunluk })
  let hata: unknown
  // Boş önbellekte null dönülür ki sunucuya sorulsun.
  const yazildi = await depo.kiymetIslem((mevcut) => {
    if (mevcut === null || mevcut === undefined) return null
    if (!Array.isArray(mevcut)) return undefined
    try {
      return fn(mevcut)
    } catch (e) {
      hata = e
      return undefined
    }
  })
  if (!yazildi) {
    await depo.guncelle({ [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
    throw hata instanceof Error ? hata : new Error(DEGISTI)
  }
  await depo.guncelle({ _meta: { updatedAt: gunluk.t, device: 'v2-web' }, [`v2Kayit/${kayitNo}/durum`]: 'tamam' })
}

export async function kiymetIslemi(depo: Depo, islem: KiymetIslemi, { kim, simdi, kayitNo }: Kim) {
  const liste = await depo.oku('kiymet')
  if (!Array.isArray(liste)) throw new Error('Kıymet listesi okunamadı.')
  const { sira } = islemUygula(liste, islem)
  const satir = islem.sil ?? islem.degistir!.eski
  const { eski, yeni } = ozet(islem)
  await yazListe(depo, kayitNo, {
    sasi: sasiAnahtari(satir.sasi), t: simdi, kim, durum: 'basladi',
    degisen: [{ yol: 'kiymetSatiri', eski, yeni }],
    kiymet: { ...(islem.sil ? { sil: { satir: islem.sil, sira } } : {}), ...(islem.degistir ? { degistir: islem.degistir } : {}) },
  }, (mevcut) => islemUygula(mevcut, islem).yeni)
}

export async function kiymetGeriAl(depo: Depo, id: string, { kim, simdi, kayitNo }: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  if (!k?.kiymet) throw new Error('Kayıt bulunamadı.')
  const iz = k.kiymet
  const liste = await depo.oku('kiymet')
  if (!Array.isArray(liste)) throw new Error('Kıymet listesi okunamadı.')
  tersUygula(liste, iz)
  await yazListe(depo, kayitNo, {
    sasi: k.sasi, t: simdi, kim, durum: 'basladi', geriAlinan: id, kiymet: iz,
    degisen: k.degisen.map((d) => ({ yol: d.yol, eski: d.yeni ?? null, yeni: d.eski ?? null })),
  }, (mevcut) => tersUygula(mevcut, iz))
}

/** Listedeki sorunlar. Şasisi boş satırlar kapsam dışıdır. Hiçbiri kendiliğinden uygulanmaz. */
export function temizlikOnerileri(liste: unknown[]): Oneri[] {
  const satirlar = liste.filter(nesne).filter((r) => metin(r.sasi))
  const adet = new Map<string, KiymetSatir[]>()
  for (const r of satirlar) adet.set(metin(r.sasi), [...(adet.get(metin(r.sasi)) ?? []), r])
  const sonuc: Oneri[] = []
  const ekle = (baslik: string, ayrinti: string, islem: KiymetIslemi) =>
    sonuc.push({ id: `${baslik}|${satirAnahtari(islem.sil ?? islem.degistir!.eski)}`, baslik, ayrinti, islem })
  const tanim = (r: KiymetSatir) => [r.marka, r.model, r.tarih, r.durum, r.kiymet && `kıymet ${r.kiymet}`].map(metin).filter(Boolean).join(' · ')

  for (const [sasi, grup] of adet) {
    if (sasi.length !== 17) {
      for (const r of grup) ekle(`${sasi} · ${sasi.length} hane`, `Satır silinir: ${tanim(r)}`, { sil: r })
      continue
    }
    for (const r of grup) {
      const tarih = String(r.tarih ?? '').replace(/\.{2,}/g, '.')
      const yeni = { ...r, sasi, ...(r.tarih === undefined ? {} : { tarih }) }
      if (yeni.sasi !== r.sasi) ekle(`${sasi} · şaside boşluk`, 'Baştaki/sondaki boşluk silinir.', { degistir: { eski: r, yeni } })
      else if (r.tarih !== undefined && tarih !== r.tarih) ekle(`${sasi} · bozuk tarih`, `${String(r.tarih)} → ${tarih}`, { degistir: { eski: r, yeni } })
    }
    if (grup.length < 2) continue
    const [ilk, ikinci] = grup
    // Dolu ve birbirinden farklı tutar varsa hangisinin doğru olduğuna kişi karar verir.
    if (['kiymet', 'fatura'].some((k) => metin(ilk[k]) && metin(ikinci[k]) && metin(ilk[k]) !== metin(ikinci[k]))) continue
    const [kalan, giden] = !metin(ilk.kiymet) && metin(ikinci.kiymet) ? [ikinci, ilk] : [ilk, ikinci]
    const model = metin(giden.model).startsWith(metin(kalan.model)) && metin(giden.model).length > metin(kalan.model).length ? giden.model : undefined
    ekle(`${sasi} · mükerrer`,
      `Kalan: ${tanim(kalan)}${model ? ` (model "${String(model)}" olur)` : ''}. Silinen: ${tanim(giden)}`,
      { sil: giden, ...(model ? { degistir: { eski: kalan, yeni: { ...kalan, model } } } : {}) })
  }
  return sonuc
}
