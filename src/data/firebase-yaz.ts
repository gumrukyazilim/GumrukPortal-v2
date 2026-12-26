// Uygulamada veritabanına yazan TEK dosya. scripts/kontrol.mjs burada yalnızca `runTransaction`
// ve `update` kullanımına izin verir; `set`, `remove`, `push` her yerde yasaktır.
// Neyin, hangi koşulla yazılacağı lib/duzenle.ts'tedir.
import { get, ref, runTransaction, update } from 'firebase/database'
import { kayitYoluUygun, yamaYoluUygun, type Depo } from '@/lib/duzenle'
import { auth, db } from './firebase-oku'

/** Yalnız onaylı yönetici. Sunucu kuralları da aynısını ister. */
export async function yaziciAc(kok: string): Promise<{ depo: Depo; kim: string }> {
  const kullanici = auth.currentUser
  if (!kullanici) throw new Error('Oturum kapalı.')
  const profil = (await get(ref(db, `users/${kullanici.uid}`))).val() as { role?: string; onay?: boolean } | null
  if (profil?.role !== 'admin' || profil.onay !== true) throw new Error('Düzenleme yalnızca yöneticiye açık.')
  if (!navigator.onLine) throw new Error('İnternet bağlantısı yok; hiçbir şey yazılmadı.')

  const depo: Depo = {
    oku: async (yol) => (await get(ref(db, `${kok}/${yol}`))).val(),
    islem: async (yol, fn) => {
      if (!kayitYoluUygun(yol)) throw new Error(`Yazılamaz yol: ${yol}`)
      const sonuc = await runTransaction(ref(db, `${kok}/${yol}`), fn, { applyLocally: false })
      return sonuc.committed && sonuc.snapshot.exists()
    },
    guncelle: async (yama) => {
      const yasak = Object.keys(yama).find((y) => !yamaYoluUygun(y))
      if (yasak) throw new Error(`Yazılamaz yol: ${yasak}`)
      await update(ref(db, kok), yama)
    },
  }
  // Günlüğü firma hesapları da okuyabildiği için e-postanın yalnız ilk kısmı yazılır.
  return { depo, kim: kullanici.email?.split('@')[0] ?? kullanici.uid }
}
