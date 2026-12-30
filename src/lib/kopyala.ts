import { useCallback, useEffect, useState } from 'react'

export type KopyaSonucu = 'bos' | 'tamam' | 'hata'

/** Panoya yazar; sonucu 1,5 saniye gösterir ve yazılıp yazılmadığını döndürür. */
export function useKopyala() {
  const [sonuc, setSonuc] = useState<KopyaSonucu>('bos')

  useEffect(() => {
    if (sonuc === 'bos') return
    const t = setTimeout(() => setSonuc('bos'), 1500)
    return () => clearTimeout(t)
  }, [sonuc])

  const kopyala = useCallback(async (metin: string) => {
    try {
      await navigator.clipboard.writeText(metin)
      setSonuc('tamam')
      return true
    } catch {
      setSonuc('hata')
      return false
    }
  }, [])

  return [sonuc, kopyala] as const
}
