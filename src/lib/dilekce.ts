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

/** Araç kaydından doldurulabilen alanlar; gerisi elle yazılır. İmza bilerek boş bırakılır. */
export function onDoldur(anahtar: string, satir: AracSatiri, vergiNo: string, bugun: Date): Record<string, string> {
  const d = satir.arac
  const yazi = (v: unknown) => String(v ?? '').trim()
  const bilinen: Record<string, string> = {
    firma: yazi(d.firma), sasi: yazi(d.sasi), marka: yazi(d.marka), model: yazi(d.model), yil: yazi(d.yil),
    beyanname: yazi(d.beyanname), vkn: vergiNo, distributor: distributorBul(yazi(d.marka)),
    tescil_tarihi: tarihOku(d.beynmCif) ? tarihYaz(tarihOku(d.beynmCif)) : '',
  }
  return Object.fromEntries(SABLONLAR[anahtar].alanlar.map((a: DilekceAlani) => [
    a.id,
    a.bugun ? tarihYaz(bugun).split('.').join(' / ') : bilinen[a.id] || a.varsayilan || (a.tip === 'date' && a.id === 'tarih' ? isoTarih(d.beynmCif) : ''),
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
  return metin.replace(/\{\{(\w+)\}\}/g, (_, p: string) => {
    const id = p.toLowerCase()
    if (goster[id]) return goster[id]
    if (id === 'kiymet_yazi_no_1' || id === 'kiymet_yazi_no_2') return 'E-........................'
    if (id === 'kiymet_yazi_tarih_1' || id === 'kiymet_yazi_tarih_2') return '..../..../........'
    if (id === 'makbuz_tarihi') return `[… / ${String(bugun.getMonth() + 1).padStart(2, '0')} / ${bugun.getFullYear()}]`
    if (id === 'makbuz_no') return '[……]'
    return '..........'
  })
}
