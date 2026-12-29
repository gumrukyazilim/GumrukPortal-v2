/**
 * Yalnız firma arşivinde kalmış (ana listede ve Gelecek Araçlar'da olmayan) bir kaydı kapatır.
 * Değişen tek alan `evrak`tır; kapanış tarihi yazılmaz.
 */
import { sasiAnahtari, type DegisiklikKaydi, type Depo, type Kim } from './duzenle'

type Kayit = Record<string, unknown>
export interface ArsivKaydi { sira: string; sasi: string; arac: string; evrak: string }

const nesne = (x: unknown): x is Kayit => !!x && typeof x === 'object'
const girisler = (x: unknown) => Object.entries(nesne(x) ? x : {}).filter((g): g is [string, Kayit] => nesne(g[1]))

async function anaListedekiler(depo: Depo): Promise<Set<string>> {
  const [decl, gelecek] = await Promise.all([depo.oku('decl'), depo.oku('gelecekData')])
  return new Set([...girisler(decl), ...girisler(gelecek)].map(([, k]) => sasiAnahtari(k.sasi)))
}

/** Firmanın yalnız arşivde duran açık kayıtları. */
export async function arsivKayitlari(depo: Depo, firma: string): Promise<ArsivKaydi[]> {
  const disarida = await anaListedekiler(depo)
  return girisler(await depo.oku(`firm/${firma}`))
    .filter(([, k]) => k.evrak === 'Açık' && sasiAnahtari(k.sasi).length >= 6 && !disarida.has(sasiAnahtari(k.sasi)))
    .map(([sira, k]) => ({ sira, sasi: sasiAnahtari(k.sasi), arac: [k.marka, k.model].filter(Boolean).join(' '), evrak: 'Açık' }))
}

async function durumYaz(depo: Depo, firma: string, sasi: string, eski: string, yeni: string, kim: Kim, geriAlinan?: string) {
  const anahtar = sasiAnahtari(sasi)
  if (anahtar.length < 6) throw new Error('Şasi numarası olmayan kayıt değiştirilemez.')
  if ((await anaListedekiler(depo)).has(anahtar)) throw new Error('Bu araç ana listede ya da Gelecek Araçlar\'da; portaldan düzeltin.')
  const bulunan = girisler(await depo.oku(`firm/${firma}`)).filter(([, k]) => sasiAnahtari(k.sasi) === anahtar)
  if (bulunan.length !== 1) throw new Error(bulunan.length ? 'Arşivde bu şasiden birden fazla kayıt var.' : 'Arşiv kaydı bulunamadı.')
  const [sira, kayit] = bulunan[0]
  const degisti = 'Kayıt bu arada değişmiş; hiçbir şey yazılmadı.'
  if (kayit.evrak !== eski) throw new Error(degisti)

  await depo.guncelle({ [`v2Kayit/${kim.kayitNo}`]: {
    sasi: anahtar, t: kim.simdi, kim: kim.kim, durum: 'basladi', arsiv: { firma },
    degisen: [{ yol: 'evrak', eski, yeni }], ...(geriAlinan ? { geriAlinan } : {}),
  } satisfies DegisiklikKaydi })
  // Boş önbellekte null dönülür ki sunucuya sorulsun.
  const yazildi = await depo.islem(`firm/${firma}/${sira}`, (m) =>
    m === null || m === undefined ? null
      : nesne(m) && sasiAnahtari(m.sasi) === anahtar && m.evrak === eski ? { ...m, evrak: yeni } : undefined)
  if (!yazildi) {
    await depo.guncelle({ [`v2Kayit/${kim.kayitNo}/durum`]: 'iptal' })
    throw new Error(degisti)
  }
  await depo.guncelle({ _meta: { updatedAt: kim.simdi, device: 'v2-web' }, [`v2Kayit/${kim.kayitNo}/durum`]: 'tamam' })
}

export const arsivKapat = (depo: Depo, firma: string, sasi: string, kim: Kim) =>
  durumYaz(depo, firma, sasi, 'Açık', 'Kapalı', kim)

export async function arsivGeriAl(depo: Depo, id: string, kim: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  if (!k?.arsiv) throw new Error('Kayıt bulunamadı.')
  await durumYaz(depo, k.arsiv.firma, k.sasi, 'Kapalı', 'Açık', kim, id)
}
