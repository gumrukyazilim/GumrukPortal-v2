import { useCallback, useState } from 'react'

const ANAHTAR = 'gpv2_sutunlar'

export type SutunGorunurlugu = Record<string, boolean>

/** Yalnızca kullanıcının değiştirdikleri saklanır; sonradan eklenen sütun kendi varsayılanıyla gelir. */
function oku(): SutunGorunurlugu {
  try {
    const ham: unknown = JSON.parse(localStorage.getItem(ANAHTAR) ?? '{}')
    if (!ham || typeof ham !== 'object' || Array.isArray(ham)) return {}
    return Object.fromEntries(Object.entries(ham).filter(([, v]) => typeof v === 'boolean'))
  } catch {
    return {}
  }
}

export function useSutunSecimi() {
  const [secim, setSecim] = useState(oku)
  const yaz = useCallback((yeni: SutunGorunurlugu) => {
    setSecim(yeni)
    try {
      localStorage.setItem(ANAHTAR, JSON.stringify(yeni))
    } catch {
      // Depolama kapalıysa seçim yalnızca bu oturumda geçerli olur.
    }
  }, [])
  return [secim, yaz] as const
}
