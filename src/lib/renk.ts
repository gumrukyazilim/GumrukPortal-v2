import type { AracSatiri, KiymetSuresi } from './arac'
import type { Kademe } from './ardiye'

export type Ton = 'notr' | 'yesil' | 'sari' | 'turuncu' | 'kirmizi' | 'mavi' | 'mor'

export const TON: Record<Ton, string> = {
  notr: 'bg-muted text-muted-foreground',
  yesil: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  sari: 'bg-amber-400/15 text-amber-800 dark:text-amber-300',
  turuncu: 'bg-orange-500/15 text-orange-800 dark:text-orange-300',
  kirmizi: 'bg-red-500/10 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  mavi: 'bg-sky-500/10 text-sky-800 dark:text-sky-300',
  mor: 'bg-violet-500/10 text-violet-800 dark:text-violet-300',
}

export const KADEME_TON: Record<Kademe, Ton> = { 0: 'notr', 1: 'yesil', 2: 'sari', 3: 'turuncu', 4: 'kirmizi' }

export const KADEME_DOLGU: Record<Kademe, string> = {
  0: 'bg-muted-foreground',
  1: 'bg-emerald-500',
  2: 'bg-amber-400',
  3: 'bg-orange-500',
  4: 'bg-red-500',
}

/** Kalan gün yalnızca yasal süre daraldığında (5 gün ve altı) kırmızı olur; ardiye kademesinden etkilenmez. */
export function kalanGunTonu(s: AracSatiri): Ton {
  return typeof s.kalanGun === 'number' && s.kalanGun <= 5 ? 'kirmizi' : 'notr'
}

export function kiymetSuresiMetni({ gun, dondu }: KiymetSuresi): string {
  if (gun < 0) return 'Tarihler ters'
  return dondu ? `${gun} günde döndü` : `${gun} gündür`
}

export function kalanGunMetni(s: AracSatiri): string {
  if (typeof s.kalanGun !== 'number') return s.kalanGun ?? '—'
  return s.kalanGun === 0 ? 'Süre doldu' : `${s.kalanGun} gün`
}
