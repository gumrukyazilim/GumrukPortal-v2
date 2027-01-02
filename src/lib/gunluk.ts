import { alanAdi, EVRAK_SIRA, type DegisiklikKaydi } from './duzenle'

export type GunlukDurumu = 'gecerli' | 'geriAlindi' | 'geriAlma' | 'yazilmadi' | 'yarim'

export const DURUM_ADI: Record<GunlukDurumu, string> = {
  gecerli: '', geriAlindi: 'Geri alındı', geriAlma: 'Geri alma', yazilmadi: 'Yazılmadı', yarim: 'Yarım kaldı',
}

type Kayit = Pick<DegisiklikKaydi, 'durum' | 'geriAlinan'>

/** Hiçbir günlük satırı silinmez; geri alınanlar ve geri almalar buradan ayırt edilir. */
export function gunlukDurumlari(kayitlar: Record<string, Kayit>): Record<string, GunlukDurumu> {
  const yazildi = (k: Kayit) => k.durum === 'tamam' || k.durum === 'eksik'
  // Yarım kalan "yeni kayıt" geri alması asıl kaydı kapatmaz: tekrar denenir.
  const yarimGeri = (k: Kayit) => !!k.geriAlinan && k.durum === 'eksik' && 'gelen' in k
  const geriAlinan = new Set(Object.values(kayitlar).filter((k) => k.geriAlinan && yazildi(k) && !yarimGeri(k)).map((k) => k.geriAlinan))
  return Object.fromEntries(Object.entries(kayitlar).map(([id, k]) => [
    id,
    k.durum === 'iptal' ? 'yazilmadi'
      : !yazildi(k) ? 'yarim'
      : geriAlinan.has(id) ? 'geriAlindi'
      : yarimGeri(k) ? 'yarim'
      : k.geriAlinan ? 'geriAlma'
      : k.durum === 'eksik' ? 'yarim' : 'gecerli',
  ]))
}

/** Geri alınabilir: yazılmış, henüz geri alınmamış ve kendisi bir geri alma olmayan kayıt. */
export const geriAlinabilir = (k: Kayit, durum: GunlukDurumu) =>
  !k.geriAlinan && (durum === 'gecerli' || (durum === 'yarim' && k.durum === 'eksik'))

export const yaz = (v: unknown) =>
  v === null || v === undefined || v === '' ? 'boş' : v === true ? 'tamam' : v === false ? 'eksik'
    : String(v).length > 60 ? `${String(v).slice(0, 60)}…` : String(v)

export const degisiklikYazisi = (k: DegisiklikKaydi) => k.degisen
  .filter((x) => !x.yol.startsWith('evraklerManuel/'))
  .map((x) => x.yol === 'gelecekEkle' ? (x.yeni ? `Gelecek araç eklendi: ${x.yeni}` : `Gelecek araç kaydı çıkarıldı: ${x.eski}`)
    : x.yol === 'gelenEkle' ? (x.yeni ? `Gelen araç eklendi: ${x.yeni}` : `Gelen araç kaydı geri alındı: ${x.eski}`)
    : x.yol === 'gondericiEkle' ? (x.yeni ? `Gönderici eklendi: ${x.yeni}` : `Gönderici listeden çıkarıldı: ${x.eski}`)
    : x.yol === 'gelecekDuzenle' ? `Gelecek araç düzenlendi: ${k.aciklama ?? x.yeni}`
    : x.yol === 'gelecekSil' ? `Gelecek araç ${x.yeni ? 'geri getirildi' : 'silindi'}: ${k.aciklama ?? ''}`
    : x.yol === 'gelecekAktar' ? `Gelen Araçlar'a aktarıldı: ${k.aciklama ?? ''}`
    : x.yol === 'topluDilekce' ? `Toplu süre dilekçesi: ${x.yeni} · ${k.aciklama ?? ''}`
    : x.yol === 'kiymetSatiri' ? `Kıymet satırı: ${x.eski} → ${x.yeni}` : x.yol === 'ihtilaf' || x.yol === 'tseHazirlik'
    ? `${alanAdi(x.yol)}: ${x.eski ? 'var' : 'yok'} → ${x.yeni ? 'var' : 'yok'}`
    : x.yol === EVRAK_SIRA ? `${alanAdi(x.yol)} değişti`
    : x.yol.startsWith('evrakGizli/') ? `${alanAdi(x.yol)}: ${k.aciklama ?? 'dosya'} ${x.yeni ? 'kaldırıldı' : 'geri getirildi'}`
    : `${alanAdi(x.yol)}: ${yaz(x.eski)} → ${yaz(x.yeni)}`)
  .join(' · ')
