import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { SiralaDugmesi } from './sirala-dugmesi'

export interface Sutun<T> {
  id: string
  baslik: string
  /** Sıralama değeri; undefined her iki yönde de sona düşer. Verilmezse sütun sıralanmaz. */
  deger?: (s: T) => number | string | undefined
  hucre: (s: T) => ReactNode
}

interface Props<T> {
  ad: string
  satirlar: T[]
  sutunlar: Sutun<T>[]
  baslangic: { id: string; azalan: boolean }
  arama: string
  onArama: (s: string) => void
  aramaIpucu: string
  onSec?: (s: T) => void
  /** Verilirse satıra tıklanınca altında bu içerik açılır. */
  acilim?: (s: T) => ReactNode
  birim?: string
  bosMetin: string
  /** Değişince ilk sayfaya dönülür (süzgeç, firma vb.). */
  suzgec: string
  araclar?: ReactNode
}

const SAYFA = 15
const SABIT = 'md:first:sticky md:first:left-0 md:first:z-10 md:first:bg-card'

/** Kıymet Listesi, Gelecek Araçlar, Cari, Firma ve Özet Beyan için aramalı, sıralanır, sayfalı tablo. */
export function ListeTablosu<T extends { id: string }>({
  ad, satirlar, sutunlar, baslangic, arama, onArama, aramaIpucu, onSec, acilim, birim = 'kayıt', bosMetin, suzgec, araclar,
}: Props<T>) {
  const [siralama, setSiralama] = useState(baslangic)
  const anahtar = `${suzgec}|${arama}|${siralama.id}|${siralama.azalan}`
  const [acikIdler, setAcikIdler] = useState<ReadonlySet<string>>(new Set())
  const [konum, setKonum] = useState({ anahtar, sayfa: 0 })

  const sirali = useMemo(() => {
    const al = sutunlar.find((s) => s.id === siralama.id)?.deger
    if (!al) return satirlar
    const yon = siralama.azalan ? -1 : 1
    return [...satirlar].sort((x, y) => {
      const a = al(x)
      const b = al(y)
      if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? 1 : -1
      return yon * (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'tr'))
    })
  }, [satirlar, sutunlar, siralama])

  const sayfaSayisi = Math.max(1, Math.ceil(sirali.length / SAYFA))
  const sayfa = konum.anahtar === anahtar ? Math.min(konum.sayfa, sayfaSayisi - 1) : 0
  const git = (s: number) => setKonum({ anahtar, sayfa: s })
  const tikla = (s: T) => {
    if (!acilim) return onSec?.(s)
    const yeni = new Set(acikIdler)
    if (!yeni.delete(s.id)) yeni.add(s.id)
    setAcikIdler(yeni)
  }
  const gorunen = sirali.slice(sayfa * SAYFA, (sayfa + 1) * SAYFA)

  return (
    <section aria-label={ad} className="min-w-0 rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={arama}
            onChange={(e) => onArama(e.target.value)}
            placeholder={aramaIpucu}
            aria-label="Tabloda ara"
            className="pl-8"
          />
        </div>
        {araclar}
      </div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {sutunlar.map(({ id, baslik, deger }) => {
              const yon = siralama.id === id && (siralama.azalan ? 'desc' : 'asc')
              return (
                <TableHead
                  key={id}
                  aria-sort={yon === 'asc' ? 'ascending' : yon === 'desc' ? 'descending' : undefined}
                  className={cn('text-xs text-muted-foreground first:pl-4', SABIT)}
                >
                  {deger ? (
                    <SiralaDugmesi yon={yon} onClick={() => setSiralama({ id, azalan: yon ? !siralama.azalan : id !== 'firma' && id !== 'sasi' })}>
                      {baslik}
                    </SiralaDugmesi>
                  ) : baslik}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {gorunen.map((s) => (
            <Fragment key={s.id}>
            <TableRow
              aria-expanded={acilim && acikIdler.has(s.id)}
              tabIndex={0}
              onClick={() => tikla(s)}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  tikla(s)
                }
              }}
              className="cursor-pointer outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {sutunlar.map(({ id, hucre }, i) => (
                <TableCell key={id} className={cn('py-2.5 first:pl-4', SABIT)}>
                  {i === 0 && acilim ? (
                    <span className="flex items-center gap-2">
                      <ChevronRight className={cn('size-4 shrink-0 text-muted-foreground transition-transform', acikIdler.has(s.id) && 'rotate-90')} aria-hidden="true" />
                      {hucre(s)}
                    </span>
                  ) : hucre(s) || <span className="text-muted-foreground">—</span>}
                </TableCell>
              ))}
            </TableRow>
            {acilim && acikIdler.has(s.id) && (
              <TableRow className="bg-muted/30 hover:bg-muted/30">
                <TableCell colSpan={sutunlar.length} className="p-0 whitespace-normal">
                  {/* Tablo yana kayınca açılan liste ekranda kalsın. */}
                  <div className="sticky left-0 max-w-[calc(100vw-2.125rem)]">{acilim(s)}</div>
                </TableCell>
              </TableRow>
            )}
            </Fragment>
          ))}
          {sirali.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={sutunlar.length} className="h-32 text-center whitespace-normal text-muted-foreground">{bosMetin}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <div className="flex items-center justify-between gap-2 border-t p-3 text-sm text-muted-foreground">
        <span className="tabular-nums" aria-live="polite">
          {sirali.length ? sayfa * SAYFA + 1 : 0}–{Math.min(sirali.length, (sayfa + 1) * SAYFA)} / {sirali.length} {birim}
        </span>
        <div className="flex items-center gap-2">
          <span className="tabular-nums">Sayfa {sayfa + 1} / {sayfaSayisi}</span>
          <Button variant="outline" size="icon-sm" aria-label="Önceki sayfa" disabled={sayfa === 0} onClick={() => git(sayfa - 1)}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Sonraki sayfa" disabled={sayfa + 1 >= sayfaSayisi} onClick={() => git(sayfa + 1)}>
            <ChevronRight />
          </Button>
        </div>
      </div>
    </section>
  )
}
