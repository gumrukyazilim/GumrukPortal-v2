import type { ReactNode } from 'react'
import { KADEME_ARALIK, type Kademe } from '@/lib/ardiye'
import { TSE_ETIKET, type AracSatiri, type TseDurum } from '@/lib/arac'
import { KADEME_DOLGU, TON, type Ton } from '@/lib/renk'
import { cn } from '@/lib/utils'

export function Rozet({ ton, className, title, children }: {
  ton: Ton
  className?: string
  title?: string
  children: ReactNode
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums',
        TON[ton],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Dört ücret kademesinden kaçıncısında olduğunu gösteren küçük çubuk. */
export function KademeCubugu({ kademe }: { kademe: Kademe }) {
  return (
    <span className="inline-flex gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4].map((k) => (
        <span key={k} className={cn('h-1 w-3 rounded-full', k <= kademe ? KADEME_DOLGU[kademe] : 'bg-muted')} />
      ))}
    </span>
  )
}

export function KademeLejanti() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="font-medium">Ardiye kademesi</li>
      {([1, 2, 3, 4] as const).map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className={cn('size-2 rounded-full', KADEME_DOLGU[k])} aria-hidden="true" />
          {KADEME_ARALIK[k]}
        </li>
      ))}
    </ul>
  )
}

const TSE_TON: Record<TseDurum, Ton> = { 0: 'notr', 1: 'mavi', 2: 'yesil' }

export function TseRozeti({ tse }: { tse: TseDurum }) {
  return <Rozet ton={TSE_TON[tse]}>{TSE_ETIKET[tse]}</Rozet>
}

export function DurumRozeti({ satir }: { satir: AracSatiri }) {
  const durum = !satir.acik ? <Rozet ton="notr">Tamamlandı</Rozet>
    : satir.kiymette ? <Rozet ton="mor">Kıymette</Rozet>
    : <Rozet ton="mavi">Antrepoda</Rozet>
  if (!satir.ihtilafli) return durum
  return <>{durum} <Rozet ton="kirmizi">İhtilaflı</Rozet></>
}
