/**
 * Birden fazla araç için tek süre uzatımı dilekçesi. Araç kaydına hiçbir şey yazmaz;
 * yalnız Değişiklik Günlüğü'ne (v2Kayit) tek özet satır ekler.
 */
import type { AracSatiri } from './arac'
import { tarihOku, tarihYaz } from './bicim'
import { sasiAnahtari, type Depo, type Kim } from './duzenle'

export const VARSAYILAN_MAKAM = 'YEŞİLKÖY GÜMRÜK MÜDÜRLÜĞÜ'
export const GUNLUK_YOLU = 'topluDilekce'
export const BELIRSIZ = 'Belirsiz'

const GUMRUKLER: Record<string, string> = {
  '342400': 'Yeşilköy', '341300': 'Muratbey', '341200': 'Erenköy', '343100': 'Ambarlı',
}

/**
 * Kayıtta gümrük müdürlüğü alanı yok. Özet beyan (yoksa beyanname) numarasının 3-8. haneleri
 * idare kodudur: 26341300IM000849 → 341300. Giriş kapısı kodu (girisGumrukKodu) kullanılmaz.
 */
export function gumrukAdi(s: AracSatiri): string {
  for (const ham of [s.arac.ozetBeyan, s.arac.beyanname]) {
    const m = String(ham ?? '').replace(/\s/g, '').toUpperCase().match(/^\d{2}(\d{6})[A-Z]{2}\d+$/)
    if (m) return GUMRUKLER[m[1]] ?? m[1]
  }
  return BELIRSIZ
}

/** Seçim şasiyle tutulur; satır kimliği sıra numarası taşıdığı için veri güncellenince kayabilir. */
export function seciliSatirlar(satirlar: AracSatiri[], secim: ReadonlySet<string>): AracSatiri[] {
  const gorulen = new Set<string>()
  return satirlar.filter((s) => {
    const a = sasiAnahtari(s.arac.sasi)
    if (!secim.has(a) || gorulen.has(a)) return false
    gorulen.add(a)
    return true
  })
}

const benzersiz = (liste: string[]) => [...new Set(liste)]
const sade = (s: string) => s.toLocaleUpperCase('tr-TR')

export function uyarilar(secili: AracSatiri[], makam: string): string[] {
  if (!secili.length) return []
  const sonuc: string[] = []
  const firmalar = benzersiz(secili.map((s) => s.arac.firma || 'firması boş'))
  if (firmalar.length > 1) sonuc.push(`Farklı firmalar seçili (${firmalar.join(', ')}). Dilekçede tek firma ve tek imza olur.`)
  const hepsi = benzersiz(secili.map(gumrukAdi))
  const bilinen = hepsi.filter((g) => g !== BELIRSIZ)
  if (bilinen.length > 1) {
    sonuc.push(`${firmalar.length === 1 ? 'Aynı firmanın araçları' : 'Seçilen araçlar'} farklı gümrüklerde: ${bilinen.join(', ')}. Her müdürlüğe ayrı dilekçe gerekir.`)
  }
  const uymayan = bilinen.filter((g) => !sade(makam).includes(sade(g)))
  if (bilinen.length === 1 && uymayan.length) sonuc.push(`Araçlar ${uymayan[0]} gümrüğünde görünüyor, muhatap ise "${makam}".`)
  const belirsiz = secili.filter((s) => gumrukAdi(s) === BELIRSIZ).length
  if (belirsiz) sonuc.push(`${belirsiz} aracın gümrüğü özet beyan numarasından anlaşılamadı.`)
  const antrepoda = secili.filter((s) => tarihOku(s.arac.antTarih) || tarihOku(s.arac.beynmCif)).length
  if (antrepoda) sonuc.push(`${antrepoda} araç antrepoya alınmış veya beyannamesi tescilli; ambar süresi uzatımı gerekmeyebilir.`)
  return sonuc
}

const BOS = '..........'
const yazi = (v: unknown) => String(v ?? '').trim() || BOS
const gun = (v: unknown) => {
  const d = tarihOku(v)
  return d ? tarihYaz(d) : BOS
}

export function topluSureMetni(secili: AracSatiri[], { makam, imza, bugun }: { makam: string; imza: string; bugun: Date }): string {
  const firma = benzersiz(secili.map((s) => s.arac.firma || BOS)).join(', ') || BOS
  const hitap = sade(makam.trim()).replace(/(MÜDÜRLÜĞÜ)$/, '$1NE') || BOS
  const liste = secili.map(({ arac: d }, i) => [
    `${i + 1}. Şasi No: ${yazi(d.sasi)} · Marka / Model: ${yazi([d.marka, d.model].filter(Boolean).join(' '))}`,
    `   Özet Beyan (MRN) No: ${yazi(d.ozetBeyan)}${d.mrnNo ? ` · T2 MRN: ${d.mrnNo}` : ''} · Beyanname No: ${yazi(d.beyanname)}`,
    `   Giriş Tarihi: ${gun(d.tarih)} · Antrepo: ${gun(d.antTarih)}${d.antrepoNo ? ` (${d.antrepoNo})` : ''}`,
  ].join('\n'))
  return [
    `Tarih: ${tarihYaz(bugun).split('.').join(' / ')}`,
    hitap,
    'Gümrüğünüzde tescilli aşağıda belirtilen özet beyan muhteviyatına sahip eşyalarımızın ambar bekleme süresi dolmak üzere olduğundan, 4458 sayılı Gümrük Kanunu\'na ilişkin Gümrük Yönetmeliği\'nin 76. maddesi gereğince söz konusu özet beyanlar için 30 gün ek süre verilmesini talep etmekteyiz.',
    'Gereğini emir ve müsaadelerinize arz ederiz.',
    liste.join('\n'),
    `Saygılarımızla,\n${firma}\n${imza.trim() || BOS}`,
  ].join('\n\n')
}

/** Tek özet satır. İmza ve vergi no yazılmaz: günlüğü onaylı firma hesapları da okuyabilir. */
export async function topluDilekceKaydet(depo: Depo, secili: AracSatiri[], makam: string, { kim, simdi, kayitNo }: Kim) {
  const firma = benzersiz(secili.map((s) => s.arac.firma || 'Firma boş')).join(', ')
  const sasiler = secili.map((s) => sasiAnahtari(s.arac.sasi))
  await depo.guncelle({
    [`v2Kayit/${kayitNo}`]: {
      sasi: 'DILEKCE', t: simdi, kim, durum: 'tamam',
      degisen: [{ yol: GUNLUK_YOLU, yeni: `${firma} · ${sasiler.length} araç · ${makam.trim()}` }],
      aciklama: sasiler.join(', '),
    },
  })
}
