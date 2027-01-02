// Uygulamada veritabanına yazan TEK dosya. scripts/kontrol.mjs burada yalnızca `runTransaction`
// ve `update` kullanımına izin verir; `set`, `remove`, `push` her yerde yasaktır.
// Neyin, hangi koşulla yazılacağı lib/duzenle.ts'tedir.
import { get, ref, runTransaction, update } from 'firebase/database'
import { cariYoluUygun, listeFarkiUygun } from '@/lib/cari-yaz'
import { kayitYoluUygun, yamaYoluUygun, type Depo } from '@/lib/duzenle'
import { gelecekFarkiUygun } from '@/lib/gelecek-ekle'
import { cikarmaFarkiUygun } from '@/lib/gelen-ekle'
import { gondericiFarkiUygun } from '@/lib/gonderici-ekle'
import { kiymetFarkiUygun } from '@/lib/kiymet-temizlik'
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
    listeIslem: async (yol, fn) => {
      if (!cariYoluUygun(yol)) throw new Error(`Yazılamaz yol: ${yol}`)
      let yazilacak = false
      const sonuc = await runTransaction(ref(db, `${kok}/${yol}`), (mevcut: unknown) => {
        const yeni = fn(mevcut)
        yazilacak = yeni !== null && yeni !== undefined
        if (yazilacak && !listeFarkiUygun(mevcut, yeni)) {
          yazilacak = false
          return undefined
        }
        return yeni
      }, { applyLocally: false })
      return sonuc.committed && yazilacak
    },
    kiymetIslem: async (fn) => {
      let yazilacak = false
      const sonuc = await runTransaction(ref(db, `${kok}/kiymet`), (mevcut: unknown) => {
        const yeni = fn(mevcut)
        yazilacak = yeni !== null && yeni !== undefined
        if (yazilacak && !kiymetFarkiUygun(mevcut, yeni)) {
          yazilacak = false
          return undefined
        }
        return yeni
      }, { applyLocally: false })
      return sonuc.committed && yazilacak
    },
    gelecekIslem: async (fn) => {
      let yazilacak = false
      const sonuc = await runTransaction(ref(db, `${kok}/gelecekData`), (mevcut: unknown) => {
        const yeni = fn(mevcut)
        yazilacak = yeni !== null && yeni !== undefined
        if (yazilacak && !gelecekFarkiUygun(mevcut, yeni)) {
          yazilacak = false
          return undefined
        }
        return yeni
      }, { applyLocally: false })
      return sonuc.committed && yazilacak
    },
    gondericiIslem: async (fn) => {
      let yazilacak = false
      const sonuc = await runTransaction(ref(db, `${kok}/ekGonderici`), (mevcut: unknown) => {
        const yeni = fn(mevcut)
        yazilacak = yeni !== null && yeni !== undefined
        if (yazilacak && !gondericiFarkiUygun(mevcut, yeni)) {
          yazilacak = false
          return undefined
        }
        return yeni
      }, { applyLocally: false })
      return sonuc.committed && yazilacak
    },
    cikarIslem: async (yol, fn) => {
      if (!/^(decl|firm\/[^/.#$[\]]+)$/.test(yol)) throw new Error(`Yazılamaz yol: ${yol}`)
      let yazilacak = false
      const sonuc = await runTransaction(ref(db, `${kok}/${yol}`), (mevcut: unknown) => {
        const yeni = fn(mevcut)
        yazilacak = yeni !== null && yeni !== undefined
        if (yazilacak && !cikarmaFarkiUygun(mevcut, yeni)) {
          yazilacak = false
          return undefined
        }
        return yeni
      }, { applyLocally: false })
      return sonuc.committed && yazilacak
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
