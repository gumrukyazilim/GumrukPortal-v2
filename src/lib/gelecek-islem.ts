/**
 * Portaldaki Gelecek Araçlar işlemleri: düzenleme, durum ilerletme, silme (gelecekSilinen işaretiyle),
 * Gelen Araçlar'a aktarma ve geri alma. Her işlem kullanıcının ekranda gördüğü kaydın kopyasıyla çalışır;
 * kayıt bu arada değiştiyse hiçbir şey yazılmaz.
 */
import { sasiTemizle, sayiOku, tarihOku, tarihYaz } from './bicim'
import type { Depo, DegisiklikKaydi, Deger, Kim } from './duzenle'
import {
  ayniSasi, bosGiris, faturaOku, firmaCoz, GELECEK_DURUMLARI, gelecekListesi, girisHatasi, imza, type GelecekGiris,
} from './gelecek-ekle'
import type { GelecekArac } from './tipler'

type Satir = Record<string, unknown>
export type GelecekIslemAdi = 'ekle' | 'duzenle' | 'sil' | 'aktar'

const ALAN_ADI: Record<keyof GelecekGiris, string> = {
  firma: 'Firma', marka: 'Marka', model: 'Model', yil: 'Yıl', renk: 'Renk', sasi: 'Şasi', fatura: 'Fatura',
  cikisUlke: 'Çıkış ülkesi', tahminiGelis: 'Tahmini geliş', gonderici: 'Gönderici', gtip: 'GTİP', durum: 'Durum', not: 'Not',
}
const DEGISMIS = 'Kayıt bu arada değişmiş veya silinmiş; hiçbir şey yazılmadı. Güncel kaydı görüp tekrar deneyin.'
const meta = (simdi: number) => ({ updatedAt: simdi, device: 'v2-web' })
const anahtarOf = (x: Satir) => sasiTemizle(String(x.sasi ?? ''))
const adOf = (x: Satir) => [x.marka, x.model].filter(Boolean).join(' ') || String(x.sasi ?? 'araç')
const gecerliDurum = (d: unknown) => GELECEK_DURUMLARI.some(([x]) => x === d)

/** Portaldaki kartta "sonraki durum" düğmesi; Gümrükte'den sonrası aktarımdır. */
export function sonrakiDurum(d: unknown): string | null {
  const i = GELECEK_DURUMLARI.findIndex(([x]) => x === d)
  return i < 0 || i === GELECEK_DURUMLARI.length - 1 ? null : GELECEK_DURUMLARI[i + 1][0]
}

/** Kaydın formdaki görünümü. */
export function kayittanGiris(d: GelecekArac): GelecekGiris {
  const m = (x: unknown) => String(x ?? '')
  const tutar = sayiOku(d.fatura)
  return {
    firma: m(d.firma), marka: m(d.marka), model: m(d.model), yil: m(d.yil), renk: m(d.renk), sasi: m(d.sasi),
    fatura: tutar ? tutar.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) : '',
    cikisUlke: m(d.cikisUlke), tahminiGelis: tarihYaz(tarihOku(d.tahminiGelis)).split('.').reverse().join('-'),
    gonderici: m(d.gonderici), gtip: m(d.gtip), durum: gecerliDurum(d.durum) ? m(d.durum) : 'YÜKLENDI', not: m(d.not),
  }
}

const degisenAlanlar = (d: GelecekArac, g: GelecekGiris) => {
  const once = kayittanGiris(d)
  return (Object.keys(once) as (keyof GelecekGiris)[]).filter((k) => g[k] !== once[k])
}

/** Yalnız değiştirilen alanlar doğrulanır: okunamayan eski bir değer düzenlemeyi engellemez. */
export function duzenlemeHatasi(d: GelecekArac, g: GelecekGiris): string | null {
  const taban = { ...bosGiris(new Date(2000, 0, 1)), firma: 'x', marka: 'x' }
  return girisHatasi({ ...taban, ...Object.fromEntries(degisenAlanlar(d, g).map((k) => [k, g[k]])) })
}

/** Değiştirilmeyen alanlar (şablon, paket, evrak bağlantısı, eklenme tarihi) aynen kalır. */
export function duzenlenmis(d: GelecekArac, g: GelecekGiris, firmalar: string[]): GelecekArac {
  const yeni: Satir = { ...d }
  for (const k of degisenAlanlar(d, g)) {
    const v = g[k].trim()
    yeni[k] = k === 'firma' ? firmaCoz(v, firmalar).ad
      : k === 'marka' || k === 'model' || k === 'renk' || k === 'sasi' ? v.toUpperCase()
      : k === 'fatura' ? faturaOku(v) ?? 0
      : k === 'tahminiGelis' ? v.split('-').reverse().join('.')
      : v
  }
  // Portal gibi: kaydedilen taslak artık kontrol edilmiş sayılır.
  delete yeni.taslak
  return yeni as GelecekArac
}

/** İşlem içinde: gördüğü kaydın TEK eşi varsa `yap` uygulanır. */
function tekKayitta(depo: Depo, gorulen: Satir, yap: (liste: GelecekArac[], i: number) => GelecekArac[] | undefined) {
  const aranan = imza(gorulen)
  return depo.gelecekIslem((mevcut) => {
    // Boş önbellek: sunucuda veri varsa reddedilip gerçek listeyle yeniden çağrılır.
    if (mevcut === null || mevcut === undefined) return null
    const liste = gelecekListesi(mevcut)
    const yerler = liste.flatMap((x, i) => (imza(x) === aranan ? [i] : []))
    return yerler.length === 1 ? yap(liste, yerler[0]) : undefined
  }).catch(() => false)
}

async function mevcutMu(depo: Depo, gorulen: Satir) {
  const aranan = imza(gorulen)
  if (gelecekListesi(await depo.oku('gelecekData')).filter((x) => imza(x) === aranan).length !== 1) throw new Error(DEGISMIS)
}

/** Yeni şasi Gelecek (kendisi dışında), Gelen ve silinenlerde olmamalı. */
async function sasiBosMu(depo: Depo, anahtar: string, haric: Satir | null) {
  if (!anahtar) return
  if (await depo.oku(`gelecekSilinen/${anahtar}`)) throw new Error('Bu şasi silinenler listesinde; kaydedilmedi.')
  if (gelecekListesi(await depo.oku('decl')).some((x) => ayniSasi(x, anahtar))) throw new Error('Bu şasi Gelen Araçlar\'da kayıtlı.')
  const ayni = haric ? imza(haric) : ''
  if (gelecekListesi(await depo.oku('gelecekData')).some((x) => ayniSasi(x, anahtar) && imza(x) !== ayni)) {
    throw new Error('Bu şasi Gelecek Araçlar\'da başka bir kayıtta var.')
  }
}

const gunlukKur = (
  kim: Kim, sasi: string, yol: string, eski: Deger, yeni: Deger, aciklama: string,
  gelecek: NonNullable<DegisiklikKaydi['gelecek']>, geriAlinan?: string,
): DegisiklikKaydi => ({
  sasi, t: kim.simdi, kim: kim.kim, durum: 'basladi', degisen: [{ yol, eski, yeni }], aciklama: aciklama.slice(0, 300), gelecek,
  ...(geriAlinan ? { geriAlinan } : {}),
})

const bitir = (depo: Depo, { simdi, kayitNo }: Kim, durum: 'tamam' | 'eksik' = 'tamam') =>
  depo.guncelle({ _meta: meta(simdi), [`v2Kayit/${kayitNo}/durum`]: durum })

async function vazgec(depo: Depo, { kayitNo }: Kim, mesaj: string, yama: Record<string, unknown> = {}): Promise<never> {
  await depo.guncelle({ ...yama, [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
  throw new Error(mesaj)
}

async function yerineYaz(depo: Depo, gorulen: Satir, yeni: Satir, kim: Kim, geriAlinan?: string) {
  await mevcutMu(depo, gorulen)
  const anahtar = anahtarOf(yeni)
  if (anahtar !== anahtarOf(gorulen)) await sasiBosMu(depo, anahtar, gorulen)
  const onceki = kayittanGiris(gorulen as GelecekArac)
  const sonraki = kayittanGiris(yeni as GelecekArac)
  const farklar = (Object.keys(onceki) as (keyof GelecekGiris)[])
    .filter((k) => onceki[k] !== sonraki[k])
    .map((k) => `${ALAN_ADI[k]}: ${onceki[k] || 'boş'} → ${sonraki[k] || 'boş'}`)
  if (!!gorulen.taslak !== !!yeni.taslak) farklar.push(yeni.taslak ? 'taslak işareti geri geldi' : 'kontrol edildi')
  const aciklama = `${adOf(yeni)} · ${farklar.join(', ')}`
  await depo.guncelle({
    [`v2Kayit/${kim.kayitNo}`]: gunlukKur(kim, anahtar, 'gelecekDuzenle', adOf(gorulen), adOf(yeni), aciklama, { islem: 'duzenle', satir: gorulen, yeni }, geriAlinan),
  })
  const yazildi = await tekKayitta(depo, gorulen, (liste, i) =>
    anahtar && liste.some((x, j) => j !== i && ayniSasi(x, anahtar)) && anahtar !== anahtarOf(gorulen)
      ? undefined : liste.map((x, j) => (j === i ? (yeni as GelecekArac) : x)))
  if (!yazildi) await vazgec(depo, kim, DEGISMIS)
  await bitir(depo, kim)
}

export async function gelecekDuzenle(depo: Depo, gorulen: GelecekArac, giris: GelecekGiris, kim: Kim, firmalar: string[] = []) {
  const hata = duzenlemeHatasi(gorulen, giris)
  if (hata) throw new Error(hata)
  const yeni = duzenlenmis(gorulen, giris, firmalar)
  if (imza(yeni) !== imza(gorulen)) await yerineYaz(depo, gorulen, yeni, kim)
}

/** Yalnız durum değişir; taslak işareti durur. */
export async function gelecekDurumDegistir(depo: Depo, gorulen: GelecekArac, durum: string, kim: Kim) {
  if (!gecerliDurum(durum)) throw new Error('Durum geçersiz.')
  await yerineYaz(depo, gorulen, { ...gorulen, durum }, kim)
}

export async function gelecekSil(depo: Depo, gorulen: GelecekArac, kim: Kim) {
  await mevcutMu(depo, gorulen)
  const anahtar = anahtarOf(gorulen)
  if (anahtar && gelecekListesi(await depo.oku('gelecekData')).filter((x) => ayniSasi(x, anahtar)).length > 1) {
    throw new Error('Bu şasiden birden fazla kayıt var; portaldan silin.')
  }
  const eski = anahtar ? await depo.oku(`gelecekSilinen/${anahtar}`) : null
  const isaretYolu = `gelecekSilinen/${anahtar}`
  await depo.guncelle({
    [`v2Kayit/${kim.kayitNo}`]: gunlukKur(kim, anahtar, 'gelecekSil', adOf(gorulen), null, adOf(gorulen),
      { islem: 'sil', satir: gorulen, ...(eski ? { isaret: eski } : {}) }),
  })
  // Portal gibi önce işaret: bot arada aracı yeniden eklemesin.
  if (anahtar) {
    await depo.guncelle({
      [isaretYolu]: {
        silinme: kim.simdi, cihaz: 'v2-web', firma: String(gorulen.firma ?? ''), marka: String(gorulen.marka ?? ''), model: String(gorulen.model ?? ''),
      },
    })
  }
  const yazildi = await tekKayitta(depo, gorulen, (liste, i) => liste.filter((_, j) => j !== i))
  // İşaret geri alınmazsa duran kayıt gizlenir ve portal sonraki kaydında onu siler.
  if (!yazildi) await vazgec(depo, kim, DEGISMIS, anahtar ? { [isaretYolu]: eski } : {})
  await bitir(depo, kim)
}

/** Portaldaki gelecekAracGeldi ile aynı alanlar. */
export function gelenKaydi(d: GelecekArac, bugun: Date): Satir {
  const k: Satir = {
    firma: d.firma, marka: d.marka, model: d.model, yil: d.yil, renk: d.renk, sasi: d.sasi, fatura: d.fatura,
    tarih: tarihYaz(bugun), evrak: 'Açık', evrakLink: d.evrakLink || '', gonderici: d.gonderici || '', not: d.not || '',
  }
  if (d.tseSablon) k.tseSablon = d.tseSablon
  for (const a of ['tsePaket', 'tseEgzozPdfUrl', 'cocUrl', 'cocTrUrl', 'ordinoUrl', 'uretildigiUlke', 'cikisUlke', 'hibritSinifi', 'yakitTahrik', 'yakitTahrikManuel']) {
    if (d[a]) k[a] = d[a]
  }
  return Object.fromEntries(Object.entries(k).filter(([, v]) => v !== undefined && v !== null))
}

const sonrakiSira = (ham: unknown) =>
  Object.keys((ham ?? {}) as object).reduce((n, k) => (/^\d+$/.test(k) ? Math.max(n, Number(k) + 1) : n), 0)

/** Listeyi topluca yazmaz: yalnız boş sıraya ekler. `varsa` doğru dönerse vazgeçer. */
export async function sonaEkle(depo: Depo, liste: string, deger: unknown, varsa: (ham: unknown) => boolean) {
  for (let deneme = 0; deneme < 3; deneme++) {
    const ham = await depo.oku(liste)
    // Önceki deneme yazmış ama yanıtı kaybolmuş olabilir.
    if (varsa(ham)) return deneme > 0 && Object.values((ham ?? {}) as object).some((x) => imza(x) === imza(deger))
    const yazildi = await depo.islem(`${liste}/${sonrakiSira(ham)}`, (m) => (m === null || m === undefined ? deger : undefined)).catch(() => false)
    if (yazildi) return true
  }
  return false
}

export function aktarmaHatasi(d: GelecekArac): string | null {
  if (d.durum !== 'GÜMRÜKTE') return 'Yalnız Gümrükte durumundaki araç aktarılır.'
  if (anahtarOf(d).length < 6) return 'Aktarım için şasi numarası gerekli.'
  const firma = String(d.firma ?? '')
  if (!firma || /[/.#$[\]]/.test(firma)) return 'Firma adı boş veya geçersiz; önce düzenleyin.'
  return null
}

export async function gelecekAktar(depo: Depo, gorulen: GelecekArac, kim: Kim) {
  const hata = aktarmaHatasi(gorulen)
  if (hata) throw new Error(hata)
  await mevcutMu(depo, gorulen)
  const anahtar = anahtarOf(gorulen)
  // Harf farkı olan yazım ikinci bir firma açmasın.
  const adlar = Object.values((await depo.oku('firmNames') ?? {}) as Record<string, string>).filter(Boolean)
  const firma = firmaCoz(String(gorulen.firma), [...adlar, ...Object.keys((await depo.oku('firm') ?? {}) as object)]).ad
  const varMi = (ham: unknown) => gelecekListesi(ham).some((x) => ayniSasi(x, anahtar))
  if (varMi(await depo.oku('decl'))) throw new Error('Bu şasi zaten Gelen Araçlar\'da.')
  if (varMi(await depo.oku(`firm/${firma}`))) throw new Error('Bu şasi firma arşivinde zaten var; portaldan aktarın.')
  const yeni = gelenKaydi({ ...gorulen, firma }, new Date(kim.simdi))
  await depo.guncelle({
    [`v2Kayit/${kim.kayitNo}`]: gunlukKur(kim, anahtar, 'gelecekAktar', adOf(gorulen), yeni.tarih as string, `${adOf(gorulen)} · ${firma}`,
      { islem: 'aktar', satir: gorulen, yeni }),
  })
  if (!(await sonaEkle(depo, 'decl', yeni, varMi))) await vazgec(depo, kim, 'Gelen Araçlar\'a yazılamadı; hiçbir şey değişmedi.')
  // Bundan sonrası yarıda kalırsa araç kaybolmaz; günlükte "eksik" görünür.
  let eksik = !(await sonaEkle(depo, `firm/${firma}`, yeni, varMi))
  if (!eksik) {
    const adVar = (ham: unknown) => Object.values((ham ?? {}) as object).includes(firma)
    if (!adVar(await depo.oku('firmNames'))) eksik = !(await sonaEkle(depo, 'firmNames', firma, adVar))
  }
  if (!(await tekKayitta(depo, gorulen, (liste, i) => liste.filter((_, j) => j !== i)))) eksik = true
  await bitir(depo, kim, eksik ? 'eksik' : 'tamam')
  if (eksik) throw new Error('Araç Gelen Araçlar\'a yazıldı ama işlem tamamlanamadı. Firma kartını ve listeyi portaldan kontrol edin.')
}

/** Ekleme, düzenleme ve silme geri alınır; aktarım alınmaz (Gelen Araçlar'dan kayıt silme yolu yok). */
export async function gelecekGeriAl(depo: Depo, id: string, kim: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  const iz = k?.gelecek
  if (!k || !iz || k.geriAlinan) throw new Error('Kayıt bulunamadı.')
  const islem = iz.islem ?? 'ekle'
  if (islem === 'aktar') throw new Error('Aktarım buradan geri alınamaz; portaldan düzeltin.')
  if (islem === 'duzenle') return yerineYaz(depo, iz.yeni as Satir, iz.satir, kim, id)

  const satir = iz.satir
  const anahtar = anahtarOf(satir)
  const isaretYolu = `gelecekSilinen/${anahtar}`
  const simdiki = anahtar ? await depo.oku(isaretYolu) : null
  if (islem === 'sil') {
    if (anahtar) {
      if (gelecekListesi(await depo.oku('gelecekData')).some((x) => ayniSasi(x, anahtar))) throw new Error('Bu şasi Gelecek Araçlar\'da yeniden var; geri alınmadı.')
      if (gelecekListesi(await depo.oku('decl')).some((x) => ayniSasi(x, anahtar))) throw new Error('Bu şasi artık Gelen Araçlar\'da; geri alınmadı.')
    }
  } else if (gelecekListesi(await depo.oku('gelecekData')).filter((x) => imza(x) === imza(satir)).length !== 1) {
    throw new Error('Kayıt sonradan değişmiş, aktarılmış veya silinmiş; geri alınmadı.')
  }
  const silme = islem === 'sil'
  await depo.guncelle({
    [`v2Kayit/${kim.kayitNo}`]: gunlukKur(kim, k.sasi, silme ? 'gelecekSil' : 'gelecekEkle', silme ? null : adOf(satir), silme ? adOf(satir) : null,
      adOf(satir), { islem, satir }, id),
  })
  if (silme) {
    // İşaret önce kalkar, yoksa geri gelen kayıt görünmez.
    if (anahtar) await depo.guncelle({ [isaretYolu]: iz.isaret ?? null })
    const yazildi = await depo.gelecekIslem((mevcut) => {
      const liste = gelecekListesi(mevcut)
      return liste.some((x) => imza(x) === imza(satir) || ayniSasi(x, anahtar)) ? undefined : [satir as GelecekArac, ...liste]
    }).catch(() => false)
    if (!yazildi) await vazgec(depo, kim, 'Geri alınamadı; liste bu arada değişmiş.', anahtar ? { [isaretYolu]: simdiki } : {})
  } else {
    if (!(await tekKayitta(depo, satir, (liste, i) => liste.filter((_, j) => j !== i)))) await vazgec(depo, kim, DEGISMIS)
    // Silinmiş bir şasi yeniden eklenmişse işareti de geri gelir.
    if (anahtar && iz.isaret) await depo.guncelle({ [isaretYolu]: iz.isaret })
  }
  await bitir(depo, kim)
}
