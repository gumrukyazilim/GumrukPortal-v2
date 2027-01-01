// SALT OKUNUR Firebase erişimi. Yazma yalnızca firebase-yaz.ts dosyasındadır.
// Bu dosyaya yazma işlevi (set, update, push, remove, runTransaction) eklenmez;
// scripts/kontrol.mjs derlemeden önce bunu denetler.
import { initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth'
import { get, getDatabase, onValue, ref } from 'firebase/database'
import type { TarifeSatiri } from '@/lib/gtip-oneri'
import type { Gonderen } from '@/lib/oneriler'
import type { CariKaydi } from '@/lib/cari-yaz'
import type { DegisiklikKaydi, Etiket } from '@/lib/duzenle'
import type { Hazirlik } from '@/lib/tse-hazirlik'
import type { Arac, CariHareket, FirmaMeta, GelecekArac, KiymetKaydi } from '@/lib/tipler'

const app = initializeApp({
  // Web apiKey gizli değildir; erişimi Firebase güvenlik kuralları sınırlar.
  apiKey: 'AIzaSyDxlTVb_JsefQHCE8pFiOiDjMaEVZJNiI0',
  authDomain: 'gumruk-portal.firebaseapp.com',
  databaseURL: 'https://gumruk-portal-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'gumruk-portal',
  appId: '1:782266851006:web:30aa74f32f2ed36da4c8ef',
})
export const auth = getAuth(app)
export const db = getDatabase(app)

export type OkumaDurumu =
  | { tur: 'giris' }
  | { tur: 'yetkisiz'; mesaj: string }
  | { tur: 'hata'; mesaj: string }
  | ({ tur: 'hazir'; araclar: Arac[]; yonetici: boolean } & EkListeler)

/** Ana listeden bağımsız gelen listeler; okunana kadar null. */
export interface EkListeler {
  kiymet: KiymetKaydi[] | null
  /** Yalnızca yönetici hesabında okunur. */
  gelecek: GelecekArac[] | null
  gelecekSilinen: Record<string, unknown> | null
  cari: Record<string, CariHareket[]> | null
  firmaAdlari: string[] | null
  firmaMeta: Record<string, FirmaMeta> | null
  /** Yalnız yöneticide: portalda elle eklenen göndericiler. */
  ekGonderici: Gonderen[] | null
  /** v2'nin kendi düğümleri: ihtilaf işaretleri ve (yönetici için) değişiklik günlüğü. */
  etiketler: Record<string, Etiket> | null
  gunluk: Record<string, DegisiklikKaydi> | null
  cariGunluk: Record<string, CariKaydi> | null
  /** Yalnız yöneticide: v2'deki TSE hazırlık onayları. */
  hazirliklar: Record<string, Hazirlik> | null
}

interface Profil {
  role?: string
  onay?: boolean
  yetkiler?: { izleyici?: boolean }
}

export function araclariDinle(kok: string, bildir: (d: OkumaDurumu) => void): () => void {
  let dinlemeler: (() => void)[] = []
  const dinlemeyiBirak = () => {
    dinlemeler.forEach((b) => b())
    dinlemeler = []
  }
  let sira = 0

  const oturumuBirak = onAuthStateChanged(auth, async (kullanici) => {
    const benim = ++sira
    dinlemeyiBirak()
    if (!kullanici) return bildir({ tur: 'giris' })
    try {
      const profil = (await get(ref(db, `users/${kullanici.uid}`))).val() as Profil | null
      if (benim !== sira) return
      if (!profil?.onay) return bildir({ tur: 'yetkisiz', mesaj: 'Hesabınız henüz onaylanmamış.' })
      // Firma kullanıcıları portalda TSE ve ardiye işlemlerini görmez; burada da açılmaz.
      if (profil.role !== 'admin' && profil.yetkiler?.izleyici !== true) {
        return bildir({ tur: 'yetkisiz', mesaj: 'Bu ekran yalnızca yönetici ve izleyici hesaplarına açık.' })
      }
      const yonetici = profil.role === 'admin'
      let araclar: Arac[] | null = null
      let hata = false
      const ek: EkListeler = {
        kiymet: null, gelecek: null, gelecekSilinen: null, cari: null, firmaAdlari: null, firmaMeta: null, ekGonderici: null,
        etiketler: null, gunluk: null, cariGunluk: null, hazirliklar: null,
      }
      const dinle = (yol: string, al: (ham: unknown) => void) =>
        dinlemeler.push(onValue(
          ref(db, `${kok}/${yol}`),
          (anlik) => {
            al(anlik.val())
            if (araclar && !hata) bildir({ tur: 'hazir', araclar, yonetici, ...ek })
          },
          (h) => {
            hata = true
            bildir({ tur: 'hata', mesaj: h.message })
          },
        ))
      const liste = <T>(ham: unknown) => Object.values((ham ?? []) as T[] | Record<string, T>).filter(Boolean)
      dinle('decl', (ham) => { araclar = liste<Arac>(ham) })
      dinle('kiymet', (ham) => { ek.kiymet = liste<KiymetKaydi>(ham) })
      dinle('v2Etiket', (ham) => { ek.etiketler = (ham ?? {}) as Record<string, Etiket> })
      if (yonetici) {
        dinle('v2Kayit', (ham) => { ek.gunluk = (ham ?? {}) as Record<string, DegisiklikKaydi> })
        dinle('v2CariKayit', (ham) => { ek.cariGunluk = (ham ?? {}) as Record<string, CariKaydi> })
        dinle('v2TseHazirlik', (ham) => { ek.hazirliklar = (ham ?? {}) as Record<string, Hazirlik> })
        dinle('gelecekData', (ham) => { ek.gelecek = liste<GelecekArac>(ham) })
        dinle('gelecekSilinen', (ham) => { ek.gelecekSilinen = (ham ?? {}) as Record<string, unknown> })
        dinle('cariData', (ham) => {
          ek.cari = Object.fromEntries(Object.entries(ham ?? {}).map(([firma, l]) => [firma, liste<CariHareket>(l)]))
        })
        dinle('ekGonderici', (ham) => { ek.ekGonderici = liste<Gonderen>(ham) })
        dinle('firmNames', (ham) => { ek.firmaAdlari = liste<string>(ham) })
        // Yalnızca bu üç alan alınır; kayıtta başka bir şey (ör. giriş bilgisi) kalmışsa ekrana ulaşmaz.
        dinle('firmMeta', (ham) => {
          ek.firmaMeta = Object.fromEntries(Object.entries((ham ?? {}) as Record<string, FirmaMeta | null>)
            .map(([firma, m]) => [firma, { vergiNo: m?.vergiNo, tcNo: m?.tcNo, isArchived: m?.isArchived }]))
        })
      }
    } catch (hata) {
      if (benim === sira) bildir({ tur: 'hata', mesaj: hata instanceof Error ? hata.message : String(hata) })
    }
  })

  return () => {
    sira++
    dinlemeyiBirak()
    oturumuBirak()
  }
}

/** Veri kökünün dışındaki 87. fasıl tablosu; onaylı kullanıcı okur. Tek sefer, dinlenmez. */
export const gtipTarifesiOku = async (): Promise<TarifeSatiri[]> =>
  Object.values(((await get(ref(db, 'gtip/87'))).val() ?? {}) as Record<string, TarifeSatiri>).filter(Boolean)

export async function girisYap(eposta: string, sifre: string): Promise<void> {
  await signInWithEmailAndPassword(auth, eposta, sifre)
}
