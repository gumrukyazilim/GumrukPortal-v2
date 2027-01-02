import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { uygulamaModu, yardimGerekli } from './yazdir-yardim'

/** Aynı anda sayfada tek baskı kopyası bulunur. */
let aktifKaldir: (() => void) | null = null

/**
 * Yazdırma, tıklamanın içinde yapılır: kopya `flushSync` ile sayfaya konur ve aynı çağrıda
 * `window.print()` çalışır (telefon tarayıcıları sonradan gelen çağrıyı yok sayabiliyor).
 * Kopya `afterprint`'te hemen kaldırılmaz; iOS bu olayı önizleme bitmeden gönderebiliyor.
 */
export function useYazdirma<T>() {
  const [cikti, setCikti] = useState<T | null>(null)
  const [yardim, setYardim] = useState(false)
  const kaldirRef = useRef<(() => void) | null>(null)
  useEffect(() => () => kaldirRef.current?.(), [])

  const yazdir = useCallback((veri: T, dosyaAdi: string) => {
    aktifKaldir?.()
    const baslik = document.title
    let acildi = false
    const basladi = () => { acildi = true }
    const dokunus = () => kaldir()
    const bitti = () => window.addEventListener('pointerdown', dokunus, { capture: true, once: true })
    const kaldir = () => {
      window.removeEventListener('beforeprint', basladi)
      window.removeEventListener('afterprint', bitti)
      window.removeEventListener('pointerdown', dokunus, { capture: true })
      document.title = baslik
      setCikti(null)
      aktifKaldir = kaldirRef.current = null
    }
    flushSync(() => { setCikti(() => veri); setYardim(false) })
    // PDF olarak kaydedilince önerilen dosya adı sayfa başlığından gelir.
    document.title = dosyaAdi
    window.addEventListener('beforeprint', basladi, { once: true })
    window.addEventListener('afterprint', bitti, { once: true })
    aktifKaldir = kaldirRef.current = kaldir
    window.print()
    setTimeout(() => setYardim(yardimGerekli(uygulamaModu(), acildi)), 800)
  }, [])

  return { cikti, yardim, yazdir }
}
