/** Ana ekrandan (uygulama modunda) açıldı mı; bu modda yazdırma sessiz kalabiliyor. */
export const uygulamaModu = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true ||
  window.matchMedia('(display-mode: standalone)').matches

/** Tarayıcı `beforeprint` göndermediyse pencere açılmamış olabilir. */
export const yardimGerekli = (uygulama: boolean, pencereAcildi: boolean) => uygulama || !pencereAcildi

/** İndirilen metin dosyasının adı. */
export const metinDosyaAdi = (ad: string) => `${ad.replace(/[\\/:*?"<>|]+/g, ' ').trim().replace(/\s+/g, '_').slice(0, 100) || 'Belge'}.txt`
