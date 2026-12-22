// SALT OKUNUR Firebase erişimi.
// Bu dosyaya yazma işlevi (set, update, push, remove, runTransaction) eklenmez;
// scripts/kontrol.mjs derlemeden önce bunu denetler.
import { initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword } from 'firebase/auth'
import { get, getDatabase, onValue, ref } from 'firebase/database'
import type { Arac } from '@/lib/tipler'

const app = initializeApp({
  // Web apiKey gizli değildir; erişimi Firebase güvenlik kuralları sınırlar.
  apiKey: 'AIzaSyDxlTVb_JsefQHCE8pFiOiDjMaEVZJNiI0',
  authDomain: 'gumruk-portal.firebaseapp.com',
  databaseURL: 'https://gumruk-portal-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'gumruk-portal',
  appId: '1:782266851006:web:30aa74f32f2ed36da4c8ef',
})
const auth = getAuth(app)
const db = getDatabase(app)

export type OkumaDurumu =
  | { tur: 'giris' }
  | { tur: 'yetkisiz'; mesaj: string }
  | { tur: 'hata'; mesaj: string }
  | { tur: 'hazir'; araclar: Arac[]; yonetici: boolean }

interface Profil {
  role?: string
  onay?: boolean
  yetkiler?: { izleyici?: boolean }
}

export function araclariDinle(kok: string, bildir: (d: OkumaDurumu) => void): () => void {
  let dinlemeyiBirak: (() => void) | undefined
  let sira = 0

  const oturumuBirak = onAuthStateChanged(auth, async (kullanici) => {
    const benim = ++sira
    dinlemeyiBirak?.()
    dinlemeyiBirak = undefined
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
      dinlemeyiBirak = onValue(
        ref(db, `${kok}/decl`),
        (anlik) => {
          const ham = (anlik.val() ?? []) as Arac[] | Record<string, Arac>
          bildir({ tur: 'hazir', araclar: Object.values(ham).filter(Boolean), yonetici })
        },
        (hata) => bildir({ tur: 'hata', mesaj: hata.message }),
      )
    } catch (hata) {
      if (benim === sira) bildir({ tur: 'hata', mesaj: hata instanceof Error ? hata.message : String(hata) })
    }
  })

  return () => {
    sira++
    dinlemeyiBirak?.()
    oturumuBirak()
  }
}

export async function girisYap(eposta: string, sifre: string): Promise<void> {
  await signInWithEmailAndPassword(auth, eposta, sifre)
}
