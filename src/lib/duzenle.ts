/**
 * Faz 3A: kayıt bazlı tekil yazmanın bütün kuralları. Firebase'e doğrudan dokunmaz;
 * okuma/yazma `Depo` üzerinden yapılır, böylece canlı veri olmadan sınanır.
 */
export const TARIH_ALANLARI = {
  tarih: 'Geliş',
  ekSure: 'Ek süre',
  antTarih: 'Antrepo',
  beynmCif: 'Beyanname tescil',
  kiymVv: 'Kıymete veriliş',
  kiymGt: 'Kıymetten geliş',
  tekitTarih: 'Tekit tarihi',
} as const

export const NOT_SINIRI = 1000

/** TSE şablonundaki GTİP. Serbest yazılmaz; yalnız aracın asıl GTİP'i ile eşitlenir. */
export const SABLON_GTIP = 'tseSablon/tse-gtipNo'

/** Şablon GTİP'i asıl GTİP'ten farklıysa yazılacak değer, değilse null. */
export function sablonGtipOnerisi(kayit: unknown): string | null {
  const rakam = (yol: string) => String(degerOku(kayit, yol) ?? '').replace(/\D/g, '')
  const asil = rakam('gtip')
  const sablon = rakam(SABLON_GTIP)
  if (asil.length !== 12 || !sablon || sablon === asil) return null
  return asil.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1.$2.$3.$4.$5')
}

/** Evrak listesi: kaldırılanlar ve elle verilen sıra. Drive'a ve portalın tarama listesine dokunulmaz. */
export const EVRAK_SIRA = 'evrakSira'
const EVRAK_GIZLI = /^evrakGizli\/[\w-]{20,60}$/
const SIRA_DEGERI = /^([\w-]{20,60}(,[\w-]{20,60})*)?$/

const ROZETLER = ['ATR', 'COO', 'COC', 'ART44', 'ONAY', 'IMEI', 'EORI', 'T_ID', 'N_FATURA']

/** `null` = alan kayıtta yok. Geri alınca alan yine yok olur. */
export type Deger = string | number | boolean | null
/** Kayıt içi yol → değer. Ör. { 'evrakler/COC': true, 'evraklerManuel/COC': true } */
export type Degerler = Record<string, Deger>

export interface Depo {
  oku(yol: string): Promise<unknown>
  /** Koşullu yazma: `fn` undefined dönerse vazgeçilir. Kayıt yazıldıysa true. */
  islem(yol: string, fn: (mevcut: unknown) => unknown): Promise<boolean>
  /** Cari kart listesi için koşullu yazma; liste boşalsa da yazıldıysa true. */
  listeIslem(yol: string, fn: (mevcut: unknown) => unknown): Promise<boolean>
  /** Kıymet listesinin tamamı üzerinde koşullu yazma; yalnız `kiymetFarkiUygun` farkları geçer. */
  kiymetIslem(fn: (mevcut: unknown) => unknown): Promise<boolean>
  /** Gelecek araç listesi üzerinde koşullu yazma; yalnız `gelecekFarkiUygun` farkları geçer. */
  gelecekIslem(fn: (mevcut: unknown) => unknown): Promise<boolean>
  /** `ekGonderici` dizisi üzerinde koşullu işlem. */
  gondericiIslem: (fn: (mevcut: unknown) => unknown) => Promise<boolean>
  /** `decl` ve `firm/<firma>` listelerinden yalnız `cikarmaFarkiUygun` farkı (tek kayıt çıkarma). */
  cikarIslem(yol: string, fn: (mevcut: unknown) => unknown): Promise<boolean>
  guncelle(yama: Record<string, unknown>): Promise<void>
}

export interface Kopya {
  liste: 'firm' | 'kiymet'
  firma?: string
  eski: { yol: string; deger?: Deger }[]
}

export interface DegisiklikKaydi {
  sasi: string
  t: number
  kim: string
  durum: 'basladi' | 'tamam' | 'eksik' | 'iptal'
  degisen: { yol: string; eski?: Deger; yeni?: Deger }[]
  kopyalar?: Kopya[]
  geriAlinan?: string
  /** Günlükte görünen kısa açıklama (ör. kaldırılan dosyanın adı). */
  aciklama?: string
  /** Yalnız firma arşivindeki kayıtta yapılan değişiklik. */
  arsiv?: { firma: string }
  /** Doğrudan eklenen gelen araç: geri almak için yazılan satırların tam hali. */
  gelen?: { satir: Record<string, unknown>; yeniFirma: boolean; cari?: Record<string, unknown>; kiymet?: Record<string, unknown> }
  /** Eklenen gönderici; geri almak için. */
  gonderici?: { id: string; ad: string }
  /** Gelecek araç işlemi. `islem` yoksa eklemedir. `satir`: eklenen ya da işlemden önceki kayıt. */
  gelecek?: {
    islem?: 'ekle' | 'duzenle' | 'sil' | 'aktar'
    satir: Record<string, unknown>
    yeni?: Record<string, unknown>
    /** İşlemden önceki `gelecekSilinen` işareti. */
    isaret?: unknown
  }
  /** Kıymet listesi temizliği: geri almak için satırların tam hali. */
  kiymet?: {
    sil?: { satir: Record<string, unknown>; sira: number }
    degistir?: { eski: Record<string, unknown>; yeni: Record<string, unknown> }
  }
}

export interface Etiket {
  ihtilafli: boolean
  t: number
  kim: string
}

export const sasiAnahtari = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

/** Depoya yazılabilecek yerler. Araç listelerinin tamamı yalnız korumalı işlemlerle yazılır (kiymetIslem, cikarIslem). */
export const kayitYoluUygun = (yol: string) => /^(decl\/\d+|kiymet\/\d+|firmNames\/\d+|firm\/[^/.#$[\]]+\/\d+)$/.test(yol)
export const yamaYoluUygun = (yol: string) => /^(_meta|v2Kayit\/[\w-]+(\/durum)?|v2CariKayit\/[\w-]+(\/durum)?|v2Etiket\/[A-Z0-9]+|v2TseHazirlik\/[A-Z0-9]+|gelecekSilinen\/[A-Z0-9]+)$/.test(yol)

function tarihUygun(v: Deger): boolean {
  if (v === '') return true
  const m = typeof v === 'string' && v.match(/^(\d{2})\.(\d{2})\.(20\d{2})$/)
  if (!m) return false
  const d = new Date(+m[3], +m[2] - 1, +m[1])
  return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1
}

/** Kullanıcının girebileceği değerler. Geri almada eski değer olduğu gibi yazılır. */
function yeniUygun(yol: string, v: Deger): boolean {
  if (yol === 'not') return typeof v === 'string' && v.length <= NOT_SINIRI
  if (yol in TARIH_ALANLARI) return tarihUygun(v)
  if (yol === SABLON_GTIP) return typeof v === 'string' // değer yaz() içinde asıl GTİP ile sınanır
  if (EVRAK_GIZLI.test(yol)) return v === true || v === null
  if (yol === EVRAK_SIRA) return typeof v === 'string' && SIRA_DEGERI.test(v) && new Set(v.split(',')).size === v.split(',').length
  if (yol === 'evrakler/TSE') return v === 0 || v === 1 || v === 2
  const m = yol.match(/^evrakler(?:Manuel)?\/(\w+)$/)
  return !!m && ROZETLER.includes(m[1]) && typeof v === 'boolean'
}

export const yolIzinli = (yol: string) =>
  yol in TARIH_ALANLARI || yol === 'not' || yol === 'evrakler/TSE' || yol === SABLON_GTIP ||
  yol === EVRAK_SIRA || EVRAK_GIZLI.test(yol) ||
  ROZETLER.some((r) => yol === `evrakler/${r}` || yol === `evraklerManuel/${r}`)

type Kayit = Record<string, unknown>
const nesne = (x: unknown): Kayit | null => (x && typeof x === 'object' ? (x as Kayit) : null)

export function degerOku(kayit: unknown, yol: string): Deger {
  let x: unknown = kayit
  for (const k of yol.split('/')) x = nesne(x)?.[k]
  return (x ?? null) as Deger
}

/** Kaydın kopyasını döndürür; yalnızca verilen yollar değişir. */
export function uygula(kayit: Kayit, degerler: Degerler): Kayit {
  const yeni: Kayit = { ...kayit }
  for (const [yol, deger] of Object.entries(degerler)) {
    if (!yolIzinli(yol)) throw new Error(`Bu alan değiştirilemez: ${yol}`)
    const [bas, alt] = yol.split('/')
    if (alt === undefined) {
      if (deger === null) delete yeni[bas]
      else yeni[bas] = deger
    } else {
      const ic: Kayit = { ...nesne(yeni[bas]) }
      if (deger === null) delete ic[alt]
      else ic[alt] = deger
      yeni[bas] = ic
    }
  }
  return yeni
}

const girisler = (x: unknown) => Object.entries(nesne(x) ?? {}).filter(([, v]) => nesne(v))
const ayniSasi = (kayit: unknown, anahtar: string) => sasiAnahtari(nesne(kayit)?.sasi) === anahtar

/** Aynı aracın firma listesindeki (ve geliş tarihi için kıymet listesindeki) kopyaları. */
async function kopyalariBul(depo: Depo, anahtar: string, yollar: string[]) {
  const sonuc: { yol: string; liste: Kopya['liste']; firma?: string; kayit: unknown; alanlar: string[] }[] = []
  for (const [firma, liste] of girisler(await depo.oku('firm'))) {
    for (const [i, kayit] of girisler(liste)) {
      if (ayniSasi(kayit, anahtar)) sonuc.push({ yol: `firm/${firma}/${i}`, liste: 'firm', firma, kayit, alanlar: yollar })
    }
  }
  if (yollar.includes('tarih')) {
    for (const [i, kayit] of girisler(await depo.oku('kiymet'))) {
      if (ayniSasi(kayit, anahtar)) sonuc.push({ yol: `kiymet/${i}`, liste: 'kiymet', kayit, alanlar: ['tarih'] })
    }
  }
  return sonuc
}

export interface Istek {
  sasi: string
  yeni: Degerler
  /** Kullanıcının ekranda gördüğü değerler; kayıt bu arada değiştiyse yazılmaz. */
  gorulen: Degerler
  aciklama?: string
}

export interface Kim {
  kim: string
  simdi: number
  kayitNo: string
}

async function yaz(depo: Depo, istek: Istek, { kim, simdi, kayitNo }: Kim, geri?: { id: string; kopyalar: Kopya[] }) {
  const anahtar = sasiAnahtari(istek.sasi)
  if (anahtar.length < 6) throw new Error('Şasi numarası olmayan araç düzenlenemez.')
  const yollar = Object.keys(istek.yeni)
  if (!yollar.length || !yollar.every(yolIzinli)) throw new Error('Bu alan değiştirilemez.')
  if (!geri && !yollar.every((y) => yeniUygun(y, istek.yeni[y]))) throw new Error('Girilen değer geçersiz.')

  const bulunan = girisler(await depo.oku('decl')).filter(([, k]) => ayniSasi(k, anahtar))
  if (bulunan.length !== 1) throw new Error(bulunan.length ? 'Bu şasiden birden fazla kayıt var; portaldan düzeltin.' : 'Araç listede bulunamadı.')
  const [sira, kayit] = bulunan[0]
  const gorulenUyuyor = (k: unknown) => yollar.every((y) => degerOku(k, y) === (istek.gorulen[y] ?? null))
  const degisti = 'Kayıt bu arada değişmiş; hiçbir şey yazılmadı. Güncel değeri görüp tekrar deneyin.'
  if (!gorulenUyuyor(kayit)) throw new Error(degisti)
  if (yollar.every((y) => degerOku(kayit, y) === istek.yeni[y])) return
  if (!geri && yollar.includes(SABLON_GTIP) && (yollar.length !== 1 || istek.yeni[SABLON_GTIP] !== sablonGtipOnerisi(kayit))) {
    throw new Error("TSE şablon GTİP'i yalnız aracın asıl GTİP'i ile eşitlenebilir.")
  }

  const kopyalar = await kopyalariBul(depo, anahtar, yollar)
  const kopyaDegerleri = (k: (typeof kopyalar)[number]): Degerler => {
    if (!geri) return Object.fromEntries(k.alanlar.map((y) => [y, istek.yeni[y]]))
    const once = geri.kopyalar.find((x) => x.liste === k.liste && x.firma === k.firma)
    return Object.fromEntries(k.alanlar.map((y) => {
      const e = once?.eski.find((x) => x.yol === y)
      return [y, once ? e?.deger ?? null : istek.yeni[y]]
    }))
  }

  const gunluk: DegisiklikKaydi = {
    sasi: anahtar, t: simdi, kim, durum: 'basladi',
    degisen: yollar.map((y) => ({ yol: y, eski: degerOku(kayit, y), yeni: istek.yeni[y] })),
    kopyalar: kopyalar.map((k) => ({
      liste: k.liste, ...(k.firma ? { firma: k.firma } : {}),
      eski: k.alanlar.map((y) => ({ yol: y, deger: degerOku(k.kayit, y) })),
    })),
    ...(geri ? { geriAlinan: geri.id } : {}),
    ...(istek.aciklama ? { aciklama: istek.aciklama.slice(0, 200) } : {}),
  }
  // Önce günlük: yazma yarıda kalsa bile eski değer elde kalır.
  await depo.guncelle({ [`v2Kayit/${kayitNo}`]: gunluk })

  // Sunucudaki güncel kayıt üzerinde koşullu yazma. Boş önbellekte null dönülür ki sunucuya sorulsun.
  const kosullu = (yol: string, degerler: Degerler, kosul: (k: unknown) => boolean) =>
    depo.islem(yol, (m) => (m === null || m === undefined ? null : ayniSasi(m, anahtar) && kosul(m) ? uygula(m as Kayit, degerler) : undefined))

  if (!(await kosullu(`decl/${sira}`, istek.yeni, gorulenUyuyor))) {
    await depo.guncelle({ [`v2Kayit/${kayitNo}/durum`]: 'iptal' })
    throw new Error(degisti)
  }
  let eksik = false
  for (const k of kopyalar) {
    if (!(await kosullu(k.yol, kopyaDegerleri(k), () => true).catch(() => false))) eksik = true
  }
  // `_meta`: portalda açık kalmış eski bir sekme kaydederken çakışma uyarısı versin.
  await depo.guncelle({
    _meta: { updatedAt: simdi, device: 'v2-web' },
    [`v2Kayit/${kayitNo}/durum`]: eksik ? 'eksik' : 'tamam',
  })
  if (eksik) throw new Error('Araç kaydı yazıldı ama bir kopyası güncellenemedi. Portaldan kontrol edin.')
}

export const degistir = (depo: Depo, istek: Istek, kim: Kim) => yaz(depo, istek, kim)

/** Bir değişikliği eski değerlerine döndürür; arada başka değişiklik olduysa vazgeçer. */
export async function geriAl(depo: Depo, id: string, kim: Kim) {
  const k = (await depo.oku(`v2Kayit/${id}`)) as DegisiklikKaydi | null
  if (!k) throw new Error('Kayıt bulunamadı.')
  const degerler = (alan: 'eski' | 'yeni') => Object.fromEntries(k.degisen.map((d) => [d.yol, d[alan] ?? null]))
  await yaz(depo, { sasi: k.sasi, yeni: degerler('eski'), gorulen: degerler('yeni') }, kim, {
    id,
    kopyalar: (k.kopyalar ?? []).map((c) => ({ ...c, eski: c.eski ?? [] })),
  })
}

/**
 * v2'nin değiştirdiği ama sonradan v2 ÖNCESİ değerine dönmüş alanlar: açık kalmış eski bir portal
 * sekmesinin izi. Portalda yapılan yeni bir değişiklik uyarı vermez.
 */
export function sonradanDegisen(kayit: unknown, gunluk: DegisiklikKaydi[]): string[] {
  // Portal formu olmayan alanı '' olarak yazar.
  const sade = (v: Deger | undefined) => (v === '' || v === undefined ? null : v)
  const son = new Map<string, { eski: Deger; yeni: Deger }>()
  for (const k of [...gunluk].sort((a, b) => b.t - a.t)) {
    if (k.kiymet || k.arsiv || k.gelecek || k.gelen || k.gonderici) continue
    if (k.geriAlinan) {
      // v2'den geri alma bilinçlidir: o alanlarda daha eski kayıtlara bakılmaz.
      for (const x of k.degisen) if (!son.has(x.yol)) son.set(x.yol, { eski: null, yeni: null })
      continue
    }
    if (k.durum !== 'tamam' && k.durum !== 'eksik') continue
    for (const x of k.degisen) {
      if (x.yol !== 'ihtilaf' && x.yol !== 'tseHazirlik' && x.yol !== 'topluDilekce' && !x.yol.startsWith('evraklerManuel/') && !son.has(x.yol)) {
        son.set(x.yol, { eski: sade(x.eski), yeni: sade(x.yeni) })
      }
    }
  }
  return [...son]
    .filter(([yol, v]) => v.eski !== v.yeni && sade(degerOku(kayit, yol)) === v.eski)
    .map(([yol]) => yol)
}

export function alanAdi(yol: string): string {
  if (yol === 'ihtilaf') return 'İhtilaflı'
  if (yol === 'not') return 'Not'
  if (yol === 'evrak') return 'Evrak durumu'
  if (yol === 'tseHazirlik') return 'TSE hazırlık onayı'
  if (yol.startsWith('gelecek')) return 'Gelecek araç'
  if (yol === 'gondericiEkle') return 'Gönderici'
  if (yol === SABLON_GTIP) return 'TSE şablon GTİP'
  if (yol === EVRAK_SIRA) return 'Evrak sırası'
  if (EVRAK_GIZLI.test(yol)) return 'Evrak listesi'
  return (TARIH_ALANLARI as Record<string, string>)[yol] ?? yol.replace('evrakler/', 'Evrak ')
}

/** İhtilaflı işareti araç kaydında değil ayrı düğümdedir; portalın toplu kaydı ona dokunamaz. */
export async function etiketle(depo: Depo, sasi: string, ihtilafli: boolean, { kim, simdi, kayitNo }: Kim) {
  const anahtar = sasiAnahtari(sasi)
  if (anahtar.length < 6) throw new Error('Şasi numarası olmayan araç işaretlenemez.')
  await depo.guncelle({
    [`v2Etiket/${anahtar}`]: ihtilafli ? { ihtilafli: true, t: simdi, kim } : null,
    [`v2Kayit/${kayitNo}`]: {
      sasi: anahtar, t: simdi, kim, durum: 'tamam',
      degisen: [{ yol: 'ihtilaf', eski: !ihtilafli, yeni: ihtilafli }],
    } satisfies DegisiklikKaydi,
  })
}
