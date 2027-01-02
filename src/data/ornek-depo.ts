// Örnek veride düzenleme: yazılanlar yalnızca bellekte durur, sayfa yenilenince sıfırlanır.
import type { Depo } from '@/lib/duzenle'

type Nesne = Record<string, unknown>

export function ornekDepo(veri: Nesne, degisti: () => void): Depo {
  const oku = (yol: string) => yol.split('/').reduce<unknown>((x, k) => (x as Nesne | null)?.[k], veri) ?? null
  const koy = (yol: string, deger: unknown) => {
    const parcalar = yol.split('/')
    const son = parcalar.pop()!
    const ust = parcalar.reduce<Nesne>((x, k) => (x[k] ??= {}) as Nesne, veri)
    if (deger === null) delete ust[son]
    else ust[son] = structuredClone(deger)
  }
  return {
    oku: async (yol) => structuredClone(oku(yol)),
    islem: async (yol, fn) => {
      const sonuc = fn(structuredClone(oku(yol)))
      if (sonuc === undefined || sonuc === null) return false
      koy(yol, sonuc)
      degisti()
      return true
    },
    listeIslem: async (yol, fn) => {
      const sonuc = fn(structuredClone(oku(yol)))
      if (sonuc === undefined || sonuc === null) return false
      koy(yol, sonuc)
      degisti()
      return true
    },
    kiymetIslem: async (fn) => {
      const sonuc = fn(structuredClone(oku('kiymet')))
      if (sonuc === undefined || sonuc === null) return false
      koy('kiymet', sonuc)
      degisti()
      return true
    },
    gelecekIslem: async (fn) => {
      const sonuc = fn(structuredClone(oku('gelecekData')))
      if (sonuc === undefined || sonuc === null) return false
      koy('gelecekData', sonuc)
      degisti()
      return true
    },
    cikarIslem: async (yol, fn) => {
      const sonuc = fn(structuredClone(oku(yol)))
      if (sonuc === undefined || sonuc === null) return false
      koy(yol, sonuc)
      degisti()
      return true
    },
    gondericiIslem: async (fn) => {
      const sonuc = fn(structuredClone(oku('ekGonderici')))
      if (sonuc === undefined || sonuc === null) return false
      koy('ekGonderici', sonuc)
      degisti()
      return true
    },
    guncelle: async (yama) => {
      for (const [yol, deger] of Object.entries(yama)) koy(yol, deger)
      degisti()
    },
  }
}
