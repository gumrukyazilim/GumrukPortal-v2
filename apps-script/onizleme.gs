/**
 * GümrükPortal v2 — evrak küçük resmi. Yalnız OKUR: dosya, paylaşım ve veritabanı değiştirmez.
 * Yayınlama: Dağıt → Yeni dağıtım → Web uygulaması; "Şu kullanıcı olarak yürüt: Ben",
 * "Erişimi olanlar: Herkes". Erişim aşağıda portal girişiyle sınırlanır.
 */
const ARSIV_KLASORU = '1w79LdL2j8mIjxvbQIqvCzDdApQ-x6nT-' // GÜMRÜK ARŞİVİ
const VERITABANI = 'https://gumruk-portal-default-rtdb.europe-west1.firebasedatabase.app'

function doPost(e) {
  try {
    const istek = JSON.parse(e.postData.contents)
    const id = String(istek.id || '')
    if (!/^[\w-]{20,60}$/.test(id) || !yetkili(String(istek.token || ''))) return cevap({ ok: false })
    const dosya = DriveApp.getFileById(id)
    if (dosya.isTrashed() || !arsivde(dosya)) return cevap({ ok: false })
    const resim = kucukResim(dosya, Math.min(Math.max(Number(istek.en) || 300, 100), 1600))
    if (!resim) return cevap({ ok: false })
    return cevap({ ok: true, tip: resim.getContentType().split('/')[1], veri: Utilities.base64Encode(resim.getBytes()) })
  } catch (hata) {
    console.error(hata)
    return cevap({ ok: false })
  }
}

/**
 * Portaldaki kuralın aynısı: onaylı yönetici veya izleyici. Kimlik jetonunu Firebase doğrular;
 * sahte veya süresi geçmiş jetonla profil okunamaz.
 */
function yetkili(jeton) {
  const parca = jeton.split('.')[1]
  if (!parca) return false
  const dolgulu = parca + '==='.slice((parca.length + 3) % 4)
  const uid = String(JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(dolgulu)).getDataAsString()).user_id || '')
  if (!/^[\w-]{10,128}$/.test(uid)) return false
  const r = UrlFetchApp.fetch(VERITABANI + '/users/' + uid + '.json?auth=' + encodeURIComponent(jeton), { muteHttpExceptions: true })
  if (r.getResponseCode() !== 200) return false
  const p = JSON.parse(r.getContentText())
  return !!p && !!p.onay && (p.role === 'admin' || !!(p.yetkiler && p.yetkiler.izleyici === true))
}

/** Yalnız arşiv klasörünün altındaki dosyalar (firma / marka / şasi). */
function arsivde(dosya) {
  let ust = dosya.getParents()
  for (let i = 0; i < 8 && ust.hasNext(); i++) {
    const klasor = ust.next()
    if (klasor.getId() === ARSIV_KLASORU) return true
    ust = klasor.getParents()
  }
  return false
}

function kucukResim(dosya, en) {
  const r = UrlFetchApp.fetch('https://drive.google.com/thumbnail?id=' + dosya.getId() + '&sz=w' + en, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  })
  if (r.getResponseCode() === 200 && /^image\//.test(r.getBlob().getContentType())) return r.getBlob()
  return dosya.getThumbnail() // daha küçük, ama her zaman yetkili
}

function cevap(nesne) {
  return ContentService.createTextOutput(JSON.stringify(nesne)).setMimeType(ContentService.MimeType.JSON)
}
