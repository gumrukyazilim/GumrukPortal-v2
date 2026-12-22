import type { ReactNode } from 'react'

export function SayfaBasligi({ baslik, alt, children }: { baslik: string; alt: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{baslik}</h1>
        <p className="text-sm text-muted-foreground">{alt}</p>
      </div>
      {children}
    </div>
  )
}
