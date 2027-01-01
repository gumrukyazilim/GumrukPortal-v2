// Aynı firmanın araçları için tek ardiye (portaldaki `ardiyeUret`, 2+ seçim). Hiçbir yere yazmaz.
import type { AracSatiri } from './arac'
import { acikTarife, ardiyeTutari, type Tarifeler } from './ardiye'
import { paraYaz, tarihGoster, tarihYaz } from './bicim'

/**
 * Seçim anahtarı satır sırasından bağımsızdır: portal yeni kaydı listenin başına eklediği için
 * `id` kayar. Birbirinin aynı iki kayıt sıra numarasıyla ayrılır.
 */
export function secimAnahtarlari(satirlar: AracSatiri[]): Map<string, string> {
  const sayac = new Map<string, number>()
  return new Map(satirlar.map(({ id, arac: a }) => {
    const k = JSON.stringify([a.firma, a.tarih, a.sasi, a.beyanname, a.marka, a.model])
    const n = sayac.get(k) ?? 0
    sayac.set(k, n + 1)
    return [id, `${k}#${n}`]
  }))
}

/** Seçilenler, tablonun sıralamasıyla değil kayıt sırasıyla. Kapanmış araç seçimden düşer. */
export function seciliAraclar(satirlar: AracSatiri[], secim: ReadonlySet<string>): AracSatiri[] {
  const anahtar = secimAnahtarlari(satirlar)
  return satirlar.filter((s) => s.acik && secim.has(anahtar.get(s.id)!))
}

/** Uyarı metinleri portaldakiyle aynı. Firma ve tarih portal gibi ham değerle karşılaştırılır. */
export function topluArdiyeHatasi(secili: AracSatiri[]): string {
  if (secili.some((s) => !s.arac.tarih || s.gecenGun === null)) return 'Geliş tarihi girilmemiş!'
  const ilk = secili[0]?.arac
  if (secili.some((s) => s.arac.firma !== ilk.firma || s.arac.tarih !== ilk.tarih)) {
    return 'Seçili araçlar farklı firma veya tarihe sahip! Tek ardiye için aynı firma ve tarih olmalı.'
  }
  return ''
}

export function topluArdiyeMetni(secili: AracSatiri[], tarifeler: Tarifeler, bugun: Date, tarifeYedek: boolean): string {
  const tl = (n: number) => paraYaz(n, '₺')
  const gun = secili[0]?.gecenGun ?? 0
  const tutar = ardiyeTutari(gun, acikTarife(tarifeler, bugun.getFullYear()))
  return [
    `TOPLU ARDİYE ÖZETİ (${tarihYaz(bugun)})`,
    '',
    `Firma: ${secili[0]?.arac.firma || '-'}`,
    `Geliş Tarihi: ${tarihGoster(secili[0]?.arac.tarih) || '-'}`,
    `Araç Adedi: ${secili.length}`,
    '',
    ...secili.map(({ arac: a }, i) =>
      `${i + 1}. ${[a.marka, a.model].filter(Boolean).join(' ') || '-'} · ${a.sasi || '-'} · ${gun} gün · ${tl(tutar)}`),
    '',
    `TOPLAM ARDİYE: ${tl(tutar * secili.length)}`,
    '',
    'Giriş-çıkış, yükleme ve KDV dahil değildir.',
    ...(tarifeYedek ? ['Güncel tarife okunamadı; 2026 yedek tarifesiyle hesaplandı.'] : []),
  ].join('\n')
}
