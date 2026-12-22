import type { ReactNode } from 'react'

export function Bolum({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section className="border-t px-5 py-4 first:border-t-0">
      <h3 className="mb-3 text-xs font-medium text-muted-foreground">{baslik}</h3>
      {children}
    </section>
  )
}

export function Satir({ ad, children }: { ad: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="shrink-0 text-muted-foreground">{ad}</dt>
      <dd className="min-w-0 text-right break-words tabular-nums">{children || '—'}</dd>
    </div>
  )
}
