import { evrakDurumlari, type AracSatiri } from './arac'

/** Portaldaki sendWhatsApp mesajının evrak adları. */
const MESAJ_ADI: Record<string, string> = {
  ATR: 'ATR Belgesi', COC: 'COC Belgesi', COO: 'COO (Menşe Belgesi)', EORI: 'EORI Numarası', ART44: 'ART.44 Belgesi',
  ONAY: 'Tasdikli Evraklar', IMEI: 'IMEI / Teknik Belge', T_ID: 'Transfer ID',
}
const ACIKLAMA: Record<string, string> = {
  ONAY: 'Tasdikli/onaylı evrakların tarafımıza iletilmesi gerekmektedir.',
  T_ID: 'Ödemeye ait Transfer ID numarasının bildirilmesi gerekmektedir.',
  ATR: 'ATR dolaşım belgesinin iletilmesi beklenmektedir.',
  COC: 'COC uygunluk belgesinin iletilmesi beklenmektedir.',
  IMEI: 'IMEI/teknik belgenin iletilmesi beklenmektedir.',
}
const TSE_CUMLESI = [
  '⬜ TSE başvurusu henüz yapılmamıştır.',
  '🟡 TSE başvurusu yapılmıştır — sonuç beklenmektedir.',
  '✅ TSE onaylanmıştır.',
]
const CIZGI = '━'.repeat(24)

/**
 * Portaldaki müşteri durum mesajı, aynı biçimle. Bilerek iki farkı var: evrak durumu Araç Kartı'ndaki
 * rozetlerle aynı kurala göre belirlenir (portal yalnızca elle işaretlenene bakar), tamamlanan araçta da
 * müşteriden evrak istenmez.
 */
export function durumMesaji({ arac: d, acik, tse }: AracSatiri): string {
  // Navlun faturası portalın mesajında yok; müşteriden istenmez.
  const evraklar = evrakDurumlari(d).filter((e) => e.tip !== 'N_FATURA')
  const tamam = evraklar.filter((e) => e.tamam)
  const bekleyen = acik ? evraklar.filter((e) => !e.tamam) : []
  const bolum = (baslik: string, satirlar: string[]) => [baslik, CIZGI, ...satirlar, '']
  return [
    `*SAYIN İLGİLİ (${d.firma ?? ''})*`,
    '',
    'Sisteme kayıtlı olan aşağıdaki aracınızın gümrük süreçlerine ilişkin güncel durum bilgilendirmesidir:',
    '',
    ...bolum('🚗 *ARAÇ BİLGİLERİ*', [
      `*Araç:* ${d.marka || ''} ${d.model || ''} (${d.yil || ''})`,
      `*Şasi No:* ${d.sasi || '-'}`,
      `*Geliş Tarihi:* ${d.tarih || '-'}`,
      `*Beyanname:* ${d.beyanname || 'Hazırlık Aşamasında'}`,
      `*Dosya Durumu:* ${d.evrak || 'Açık'}`,
    ]),
    ...(acik || tse > 0 ? bolum('📋 *TSE DURUMU*', [TSE_CUMLESI[tse]]) : []),
    ...(tamam.length ? bolum('✅ *TAMAMLANAN EVRAKLAR*', tamam.map((e) => `• ${MESAJ_ADI[e.tip]} ✓`)) : []),
    ...(bekleyen.length
      ? bolum('⚠️ *BEKLENİLEN EVRAKLAR*', bekleyen.map((e) => `• ${MESAJ_ADI[e.tip]}${ACIKLAMA[e.tip] ? ` → ${ACIKLAMA[e.tip]}` : ''}`))
      : []),
    ...(acik && !bekleyen.length && tse === 2
      ? ['🎉 *Tüm evraklar tamamdır.* İşlemleriniz sonuçlandırma aşamasındadır.', '']
      : []),
    CIZGI,
    'İşlemleriniz tarafımızca titizlikle takip edilmektedir.',
    'Detaylı bilgi için lütfen iletişime geçiniz.',
    '',
    '_İyi çalışmalar dileriz._ 🙏',
  ].join('\n')
}

/** Alıcı numarası bilerek yok: telefonlar firma giriş bilgileriyle aynı düğümde ve v2 orayı okumaz. */
// wa.me köprüsü 🚗 gibi emojileri bozuyor (302 yanıtında \uFFFD); yönlendirdiği adrese doğrudan gidilir.
export const whatsappAdresi = (metin: string) => `https://api.whatsapp.com/send?text=${encodeURIComponent(metin)}`
