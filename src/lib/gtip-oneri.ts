/**
 * Gelecek araç formundaki GTİP önerisi ve otomatik dolum; hiçbir şey yazmaz. Otomatik dolum yalnız
 * araç kayıtlarından yapılır (`gtip` ya da TSE şablonundaki `tse-gtipNo`). Tarife tablosu (`gtip/87`)
 * marka/model bilmez: yalnız öneri, açıklama ve doğrulama içindir.
 */
import { sasiTemizle } from './bicim'
import { sade, type Aday } from './oneriler'
import { gtipYakitCeliskisi } from './tse-hazirlik'

export interface GtipKaynak {
  sasi?: string
  marka?: string
  model?: string
  gtip?: string
  tseSablon?: Record<string, unknown>
}

/** Noktasız 12 hane; eksik ya da okunamayan kod boş. Portaldaki `_gtipSadeceKod` gibi yalnız baştaki kod okunur. */
export function gtipRakam(ham: unknown): string {
  const m = String(ham ?? '').match(/^\s*(\d{4}(?:[.\s]?\d{2}){0,4})(?!\d)/)
  const r = m ? m[1].replace(/\D/g, '') : ''
  return r.length === 12 ? r : ''
}

/**
 * Beyanname kartında kodun altına yazılan tarife notu. `tarife` verilmemişse (yükleniyor) not yoktur;
 * boşsa tablo okunamamıştır ve "tabloda yok" denmez.
 */
export function tarifeNotu(tarife: Map<string, string> | undefined, gtip: string): { not?: string; uyari?: boolean } {
  if (!tarife) return {}
  if (!gtip.trim()) return { not: 'GTİP girilmemiş' }
  const kod = gtipRakam(gtip)
  if (!kod) return { not: 'GTİP 12 hane değil', uyari: true }
  if (!tarife.size) return { not: 'Tarife tablosu okunamadı' }
  const aciklama = tarife.get(kod)
  if (aciklama === undefined) return { not: 'Tarife tablosunda yok', uyari: true }
  return { not: aciklama || 'Açıklaması eksik' }
}

export const gtipYaz = (rakam: string) => rakam.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$1.$2.$3.$4.$5')

const anahtar = (s: unknown) => sade(String(s ?? '')).replace(/[^\p{L}\p{N}]/gu, '')

export interface GtipAdayi extends Aday {
  aciklama: string
  /** Tarife tablosundaki açıklama. */
  ek?: string
  /** Yalnız tabloda olan, geçmişte kullanılmamış kod. */
  yalnizTarife?: boolean
}

export interface TarifeSatiri { gtip?: string; tanim?: string }

/**
 * Tire sayısı düzeyi gösterir. Sonraki parçadan derin ya da aynı düzeydeki parça, önceki grubun satır
 * başında kalmış başlığıdır ve atılır.
 */
function temizTanim(ham: unknown): string {
  const p = String(ham ?? '').split(/((?:(?<=^|\s)-(?=\s|$)\s*)+)/)
  const parcalar = [{ duzey: 0, metin: p[0] }]
  for (let i = 1; i < p.length; i += 2) parcalar.push({ duzey: p[i].split('-').length - 1, metin: p[i + 1] })
  const kalan: string[] = []
  let enAz = Infinity
  for (const { duzey, metin } of parcalar.reverse()) {
    const t = metin.replace(/[\s:›]+$/, '').trim()
    if (!t || (duzey && duzey >= enAz)) continue
    if (duzey) enAz = duzey
    kalan.unshift(t)
  }
  return kalan.join(' › ')
}

/** 87.03'te 7-8. hane: 10/11/19 yeni, 90 kullanılmış. Alt satırların açıklaması bunu yazmayabiliyor. */
function durumEkle(kod: string, metin: string): string {
  if (!metin || !/^8703[23468]/.test(kod) || /Yeni olanlar|Kullanılmış olanlar/.test(metin)) return metin
  const durum = { '10': 'Yeni olanlar', '11': 'Yeni olanlar', '19': 'Yeni olanlar', '90': 'Kullanılmış olanlar' }[kod.slice(6, 8)]
  return durum ? `${metin} › ${durum}` : metin
}

const parantezTam = (s: string) => s.split('(').length === s.split(')').length

/**
 * Tabloda metinler bir satır kaymış: "-" ile başlamayıp ilk ayraca kadar ")" ile biten parça ÖNCEKİ
 * satırın sonudur ("… şarj edilenler hariç) - - Yeni olanlar"). Parça geri taşınır; yoksa şarj
 * edilebilir hibritte "hariç" yazar. Kardeş satırlarda aynı parça tekrar eder; onlardan yalnız silinir.
 */
function kaymayiDuzelt(satirlar: TarifeSatiri[]): TarifeSatiri[] {
  const sirali = satirlar.filter((s) => s?.gtip).map((s) => ({ gtip: String(s.gtip), tanim: String(s.tanim ?? '').trim() }))
    .sort((a, b) => (a.gtip < b.gtip ? -1 : a.gtip > b.gtip ? 1 : 0))
  sirali.forEach((s, i) => {
    const m = i ? s.tanim.match(/^([^-].*?\))(?=\s+-|$)/) : null
    if (!m) return
    const oncekiYarim = !parantezTam(sirali[i - 1].tanim)
    // Eksiksiz bir parantez yalnız önceki satır yarımken ona aittir.
    if (!oncekiYarim && parantezTam(m[1])) return
    if (oncekiYarim) sirali[i - 1].tanim += ` ${m[1]}`
    s.tanim = s.tanim.slice(m[1].length).trim()
  })
  return sirali
}

/**
 * Tam (12 haneli) kod → açıklama; 6 haneli başlık başa eklenir. Düzeltmeden sonra parantezi hâlâ
 * bozuk kalan açıklama gösterilmez: yanlış açıklamadan boşu iyidir.
 */
export function tarifeHazirla(ham: TarifeSatiri[]): Map<string, string> {
  const satirlar = kaymayiDuzelt(ham)
  const rakam = (s: TarifeSatiri) => String(s?.gtip ?? '').replace(/\D/g, '')
  const basliklar = new Map(satirlar.filter((s) => rakam(s).length === 6).map((s) => [rakam(s), temizTanim(s.tanim)]))
  return new Map(satirlar.filter((s) => rakam(s).length === 12)
    .map((s) => {
      const metin = [basliklar.get(rakam(s).slice(0, 6)), temizTanim(s.tanim)].filter(Boolean).join(' › ')
      return [rakam(s), parantezTam(metin) ? durumEkle(rakam(s), metin) : '']
    }))
}

/** Listede metnin sonu kesilir; en ayırt edici parça başta olsun diye sıra ters çevrilir. */
const sonuBasa = (s: string) => s.split(' › ').reverse().join(' — ')

export interface GtipOnerisi {
  /** Yalnız tek bir aday güvenliyse dolu. */
  oto: { kod: string; ipucu: string } | null
  /** Model eşleşenler, sonra aynı marka, sonra diğerleri. */
  adaylar: GtipAdayi[]
  /** Aynı marka+model için birden fazla kod: seçim kullanıcıya bırakılır. */
  uyari: string
}

/** `kendi`: düzenlenen aracın kaydı. */
export function gtipOnerisi(
  kaynaklar: GtipKaynak[], marka: string, model: string, kendi?: GtipKaynak, tarife: Map<string, string> = new Map(),
): GtipOnerisi {
  const ma = anahtar(marka)
  const mo = anahtar(model)
  const gorulen = new Set<string>()
  interface Kod { sayi: number; model: number; marka: number; guvenli: number; adlar: Set<string> }
  const kodlar = new Map<string, Kod>()
  for (const k of kaynaklar) {
    const kod = gtipRakam(k.gtip) || gtipRakam(k.tseSablon?.['tse-gtipNo'])
    if (!kod) continue
    // Aynı araç hem Gelecek hem Gelen listesinde olabilir.
    const sasi = sasiTemizle(String(k.sasi ?? ''))
    if (sasi) {
      if (gorulen.has(sasi)) continue
      gorulen.add(sasi)
    }
    const x = kodlar.get(kod) ?? { sayi: 0, model: 0, marka: 0, guvenli: 0, adlar: new Set<string>() }
    kodlar.set(kod, x)
    x.sayi++
    const ad = [k.marka, k.model].filter(Boolean).join(' ').toUpperCase()
    if (ad) x.adlar.add(ad)
    if (ma && anahtar(k.marka) === ma) {
      x.marka++
      if (mo && anahtar(k.model) === mo) {
        x.model++
        // Yalnız şablon yakıtı: kayıttaki diğer yakıt alanları hibrit araçta "Benzin" olabilir.
        if (!gtipYakitCeliskisi(kod, k.tseSablon?.['tse-yakitTuru'])) x.guvenli++
      }
    }
  }
  const sirali = [...kodlar].sort(([a, x], [b, y]) => y.model - x.model || y.marka - x.marka || y.sayi - x.sayi || a.localeCompare(b))
  const adaylar: GtipAdayi[] = sirali.map(([kod, x]) => {
    const adlar = [...x.adlar]
    const aciklama = x.model
      ? `${[marka, model].join(' ').trim().toUpperCase()} · ${x.model} kayıt`
      : `${adlar.slice(0, 2).join(', ')}${adlar.length > 2 ? '…' : ''} · ${x.sayi} kayıt`
    return { deger: gtipYaz(kod), sayi: x.sayi, aciklama }
  })

  const kendiKod = gtipRakam(kendi?.tseSablon?.['tse-gtipNo'])
  /** Geçmiş sırası korunur; tabloda olanlara açıklama eklenir, kalan tablo kodları sona gelir. */
  const tamamla = (gecmis: GtipAdayi[]): GtipAdayi[] => {
    const var_ = new Set(gecmis.map((a) => gtipRakam(a.deger)))
    return [
      ...gecmis.map((a) => {
        const ek = tarife.get(gtipRakam(a.deger))
        return ek ? { ...a, ek: sonuBasa(ek) } : a
      }),
      ...[...tarife].filter(([kod]) => !var_.has(kod))
        .map(([kod, ek]) => ({ deger: gtipYaz(kod), sayi: 0, aciklama: 'Tarife tablosu', ek: sonuBasa(ek), yalnizTarife: true })),
    ]
  }
  if (kendiKod && (!ma || anahtar(kendi?.marka) === ma) && (!mo || anahtar(kendi?.model) === mo)) {
    const deger = gtipYaz(kendiKod)
    const celiski = !!gtipYakitCeliskisi(kendiKod, kendi?.tseSablon?.['tse-yakitTuru'])
    const baska = sirali.some(([kod, x]) => x.model && kod !== kendiKod)
    return {
      oto: celiski ? null : {
        kod: deger,
        ipucu: `Aracın TSE şablonundan geldi${baska ? '; bu modelin diğer kayıtlarında farklı GTİP de var, kontrol edin' : ''}`,
      },
      adaylar: tamamla([{ deger, sayi: 1, aciklama: 'Aracın TSE şablonu' }, ...adaylar.filter((a) => a.deger !== deger)]),
      uyari: celiski ? 'Şablondaki GTİP yakıt türüyle çelişiyor; otomatik doldurulmadı.' : '',
    }
  }
  const eslesen = sirali.filter(([, x]) => x.model)
  const tek = eslesen.length === 1 && eslesen[0][1].guvenli === eslesen[0][1].model ? eslesen[0] : null
  return {
    oto: tek ? { kod: gtipYaz(tek[0]), ipucu: `${[marka, model].join(' ').trim().toUpperCase()} · ${tek[1].model} kayıttan geldi, kontrol edin` } : null,
    adaylar: tamamla(adaylar),
    uyari: eslesen.length > 1 ? `Bu model için ${eslesen.length} farklı GTİP var, listeden seçin.`
      : eslesen.length && !tek ? 'Kayıtlardaki GTİP yakıt türüyle çelişiyor; otomatik doldurulmadı.' : '',
  }
}

/**
 * Boş alanda ve tam kod yazılıyken yalnız geçmiş kodlar. Rakam: geçmişte kodun içinde, tabloda başından
 * aranır (noktalar sayılmaz). Harf içeren arama açıklamada yapılır. Sıra korunur.
 */
export function gtipAra<T extends Aday & { aciklama?: string; ek?: string; yalnizTarife?: boolean }>(adaylar: T[], arama: string): T[] {
  const q = arama.replace(/[.\s]/g, '')
  if (!q || gtipRakam(arama)) return adaylar.filter((a) => !a.yalnizTarife).slice(0, 30)
  if (/^\d+$/.test(q)) {
    return adaylar.filter((a) => {
      const kod = a.deger.replace(/\./g, '')
      return a.yalnizTarife ? kod.startsWith(q) : kod.includes(q)
    }).slice(0, 30)
  }
  const metin = sade(arama)
  return metin.length < 3 ? [] : adaylar.filter((a) => sade(`${a.aciklama ?? ''} ${a.ek ?? ''}`).includes(metin)).slice(0, 30)
}
