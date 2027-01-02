import { createPortal } from 'react-dom'
import type { ArdiyeVerisi } from '@/lib/ardiye'
import { ArdiyeSablonu } from './ardiye-sablonu'

/** Yatay A4 resmî tablonun yazdırma kopyası. `olcek` uzun tabloyu tek sayfaya sığdırır. */
export function ArdiyeCiktisi({ v, olcek }: { v: ArdiyeVerisi; olcek?: number }) {
  return createPortal(
    <div className="yazdirma-alani">
      <style>{'@page { size: A4 landscape; margin: 0 }'}</style>
      <div style={{ zoom: olcek }}><ArdiyeSablonu v={v} /></div>
    </div>,
    document.body,
  )
}
