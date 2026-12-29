/** Portaldaki dilekceHtmlUret'in yer tutucu kuralları; çıktı düz metindir. Hiçbir şey kaydedilmez. */
import type { AracSatiri } from './arac'
import { tarihOku, tarihYaz } from './bicim'
import { DISTRIBUTORLER, SABLONLAR, type DilekceAlani } from './dilekce-sablonlari'

/** Portaldaki parseParaTR. */
export function paraOku(v: string): number {
  let s = v.replace(/[^0-9.,-]/g, '').trim()
  if (!s) return 0
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.')
  else if (s.includes('.')) {
    const p = s.split('.')
    if (p.length > 2 || (p.length === 2 && p[1].length === 3)) s = s.replace(/\./g, '')
  } else if (s.includes(',')) s = s.replace(',', '.')
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}
const para = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const temizMarka = (s: string) =>
  s.replace(/[İıi]/g, 'I').replace(/[Şş]/g, 'S').replace(/[Ğğ]/g, 'G').replace(/[Üü]/g, 'U').replace(/[Öö]/g, 'O').replace(/[Çç]/g, 'C').toUpperCase().trim()

export function distributorBul(marka: string): string {
  const m = temizMarka(marka)
  if (!m) return ''
  return DISTRIBUTORLER.find((d) => d.markalar.some((x) => {
    const y = temizMarka(x)
    return m.includes(y) || y.includes(m)
  }))?.dist ?? ''
}

const isoTarih = (ham: unknown) => {
  const d = tarihOku(ham)
  return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''
}

/** Portaldaki _dlkCezaKararNo: evrak ajanının yazdığı ceza kararı numarası. */
function cezaKararNo(d: Record<string, unknown>): string {
  const liste = Object.values((d.ekTahakkuklar ?? {}) as Record<string, { tur?: string; kararNo?: unknown } | null>)
  const k = liste.find((x) => x?.tur === 'CEZA_KARARI' && x.kararNo) ?? liste.find((x) => /CK/i.test(String(x?.kararNo || '')))
  return k ? String(k.kararNo) : ''
}

/**
 * Portaldaki dilekceAracSecildi eşlemesi. Unvan ve imza yetkilisi bilerek doldurulmaz;
 * portalın üç araca özel elle yazdığı kıymet yazı numaraları da alınmadı.
 */
export function onDoldur(anahtar: string, satir: AracSatiri, vergiNo: string, bugun: Date): Record<string, string> {
  const d = satir.arac as unknown as Record<string, unknown>
  const yazi = (...v: unknown[]) => String(v.find(Boolean) ?? '').trim()
  const yaziNo1 = yazi(d.kiymetYaziNo1, d.yaziNo1, d.dosyaNo)
  const bilinen: Record<string, string> = {
    firma: yazi(d.firma), sasi: yazi(d.sasi), marka: yazi(d.marka), model: yazi(d.model), yil: yazi(d.yil),
    beyanname: yazi(d.beyanname), fatura: yazi(d.fatura), kiymet: yazi(d.kiymet), mrn: yazi(d.ozetBeyan),
    distributor: distributorBul(yazi(d.marka)), vkn: vergiNo,
    kiymet_yazi_no_1: yaziNo1,
    kiymet_yazi_tarih_1: isoTarih(yazi(d.kiymVv, d.kiymGt, d.kiymetTarihi1, d.tarih)),
    kiymet_yazi_no_2: yazi(d.kiymetYaziNo2, d.yaziNo2, d.tekitNo),
    kiymet_yazi_tarih_2: isoTarih(yazi(d.tekitTarih, d.kiymetTarihi2)),
    dosya_no: yazi(d.kiymetGelenCevap) || yaziNo1,
    kiymet_tarihi: isoTarih(d.kiymGt),
    giris_tarihi: isoTarih(yazi(d.antTarih, d.tarih, d.tahminiGelis)),
    gelis_tarihi: isoTarih(yazi(d.antTarih, d.tarih, d.tahminiGelis)),
    tescil_tarihi: yazi(d.beynmCif, d.tarih),
    ceza_karar_no: yazi(d.cezaKararNo) || cezaKararNo(d),
    uzlasma_no: yazi(d.uzlasmaNo),
    makbuz_tarihi: yazi(d.uzlasmaMakbuzTarih),
    makbuz_no: yazi(d.uzlasmaMakbuzNo),
  }
  return Object.fromEntries(SABLONLAR[anahtar].alanlar.map((a: DilekceAlani) => [
    a.id, a.bugun ? tarihYaz(bugun).split('.').join(' / ') : bilinen[a.id] || a.varsayilan || '',
  ]))
}

export function dilekceMetni(anahtar: string, girilen: Record<string, string>, bugun: Date): string {
  const s = SABLONLAR[anahtar]
  const alanlar = new Map(s.alanlar.map((a) => [a.id, a]))
  const raw = Object.fromEntries(s.alanlar.map((a) => [a.id, (girilen[a.id] ?? '').trim()]))
  if (alanlar.get('fark')?.hesaplanan) {
    const k = paraOku(raw.kiymet ?? '')
    const f = paraOku(raw.fatura ?? '')
    raw.fark = raw.kiymet || raw.fatura ? para(f > 0 && k > f ? k - f : 0) : ''
  }
  const goster: Record<string, string> = {}
  for (const [id, v] of Object.entries(raw)) {
    const a = alanlar.get(id)!
    const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    goster[id] = a.tip === 'date' && iso ? `${iso[3]}.${iso[2]}.${iso[1]}` : a.etiket.includes('€') && v && id !== 'fark' ? para(paraOku(v)) : v
  }
  const metin = typeof s.metin === 'function' ? s.metin(raw) : s.metin
  // Portal tarihi belgenin üstüne ayrıca basar.
  const tarih = alanlar.has('dilekce_tarihi') ? raw.dilekce_tarihi || tarihYaz(bugun).split('.').join(' / ') : tarihYaz(bugun)
  return `Tarih: ${tarih}\n\n` + metin.replace(/\{\{(\w+)\}\}/g, (_, p: string) => {
    const id = p.toLowerCase()
    if (goster[id]) return goster[id]
    if (id === 'kiymet_yazi_no_1' || id === 'kiymet_yazi_no_2') return 'E-........................'
    if (id === 'kiymet_yazi_tarih_1' || id === 'kiymet_yazi_tarih_2') return '..../..../........'
    if (id === 'makbuz_tarihi') return `[… / ${String(bugun.getMonth() + 1).padStart(2, '0')} / ${bugun.getFullYear()}]`
    if (id === 'makbuz_no') return '[……]'
    return '..........'
  })
}
