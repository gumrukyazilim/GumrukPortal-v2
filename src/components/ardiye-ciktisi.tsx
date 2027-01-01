import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { ArdiyeVerisi } from '@/lib/ardiye'
import { ArdiyeSablonu } from './ardiye-sablonu'

/**
 * Yatay A4 resmî tablonun yazdırma kopyası. Sayfaya girince yazdırma penceresi açılır, kapanınca
 * `onBitti` ile kaldırılır. `olcek` uzun tabloyu tek sayfaya sığdırır.
 */
export function ArdiyeCiktisi({ v, olcek, onBitti }: { v: ArdiyeVerisi; olcek?: number; onBitti: () => void }) {
  const { dosyaAdi } = v
  useEffect(() => {
    // PDF olarak kaydedilince önerilen dosya adı sayfa başlığından gelir.
    const baslik = document.title
    document.title = dosyaAdi
    window.addEventListener('afterprint', onBitti)
    window.print()
    return () => {
      window.removeEventListener('afterprint', onBitti)
      document.title = baslik
    }
  }, [dosyaAdi, onBitti])

  return createPortal(
    <div className="yazdirma-alani">
      <style>{'@page { size: A4 landscape; margin: 0 }'}</style>
      <div style={{ zoom: olcek }}><ArdiyeSablonu v={v} /></div>
    </div>,
    document.body,
  )
}
