import { useEffect, useMemo, type ReactNode } from 'react'
import {
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { ChevronLeft, ChevronRight, Download, FileWarning, FolderOpen, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { KADEME_ARALIK } from '@/lib/ardiye'
import { FILTRELER, VARSAYILAN_FILTRE, type AracSatiri, type Filtre } from '@/lib/arac'
import { csvAdresi } from '@/lib/csv'
import { guvenliLink, paraYaz, sayiOku, tarihGoster, tarihOku } from '@/lib/bicim'
import { KADEME_TON, kalanGunMetni, kalanGunTonu, kiymetSuresiMetni } from '@/lib/renk'
import { useSutunSecimi, type SutunGorunurlugu } from '@/lib/sutunlar'
import { cn } from '@/lib/utils'
import { DurumRozeti, KademeCubugu, KademeLejanti, Rozet, TseRozeti } from './rozet'
import { EksikEvrak } from './eksik-evrak'
import { SasiNo } from './sasi-no'
import { SiralaDugmesi } from './sirala-dugmesi'
import { SutunMenusu } from './sutun-menusu'

const features = tableFeatures({
  columnVisibilityFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})
const h = createColumnHelper<typeof features, AracSatiri>()

const YOK: ReactNode = <span className="text-muted-foreground">—</span>
const trSirala = (a: string, b: string) => a.localeCompare(b, 'tr')
const aracAdi = (s: AracSatiri) => [s.arac.marka, s.arac.model].filter(Boolean).join(' ')

const EKSIK = 'eksik'
/** Çok sütun açıkken yana kaydırınca araç adı ekranda kalır; telefonda yer kaplamasın diye kapalı. */
const SABIT = 'md:first:sticky md:first:left-0 md:first:z-10 md:first:bg-card'

/** Kayıttaki veya hesaplanan bir tarihi gösterir; tarih olmayan metin ("Süresiz") sona sıralanır. */
const tarihSutunu = (id: string, header: string, al: (s: AracSatiri) => unknown) =>
  h.accessor((s) => tarihOku(al(s))?.getTime(), {
    id,
    header,
    sortUndefined: 'last',
    cell: ({ row: { original: s } }) => {
      const metin = tarihGoster(al(s))
      return metin ? <span className="tabular-nums">{metin}</span> : YOK
    },
  })

const columns = h.columns([
  h.accessor((s) => `${s.arac.firma ?? ''} ${aracAdi(s)}`, {
    id: 'firma',
    enableHiding: false,
    header: 'Firma / Araç',
    sortFn: (a, b, id) => trSirala(a.getValue<string>(id), b.getValue<string>(id)),
    cell: ({ row: { original: s } }) => (
      <div className="min-w-44">
        <div className="font-medium">{s.arac.firma || '—'}</div>
        <div className="text-xs text-muted-foreground">
          {aracAdi(s) || 'Araç bilgisi yok'}
          {s.arac.yil ? ` · ${s.arac.yil}` : ''}
        </div>
        <EksikEvrak satir={s} className="mt-1.5" />
      </div>
    ),
  }),
  h.accessor((s) => s.arac.sasi ?? '', {
    id: 'sasi',
    enableHiding: false,
    header: 'Şasi No',
    sortFn: (a, b, id) => trSirala(a.getValue<string>(id), b.getValue<string>(id)),
    cell: ({ row: { original: s } }) => <SasiNo sasi={s.arac.sasi} />,
  }),
  tarihSutunu('gelis', 'Geliş', (s) => s.arac.tarih),
  tarihSutunu('ilkSure', 'İlk Süre', (s) => s.ilkSureSonu),
  tarihSutunu('ekSure', 'Ek Süre', (s) => s.arac.ekSure),
  tarihSutunu('antrepo', 'Antrepo', (s) => s.arac.antTarih),
  tarihSutunu('tescil', 'Tescil', (s) => s.arac.beynmCif),
  tarihSutunu('kiymetVerilis', 'Kıymet Veriliş', (s) => s.arac.kiymVv),
  tarihSutunu('kiymetGelis', 'Kıymet Geliş', (s) => s.arac.kiymGt),
  h.accessor((s) => s.kiymetSuresi?.gun, {
    id: 'kiymetSuresi',
    header: 'Kıymet Süresi',
    sortUndefined: 'last',
    cell: ({ row: { original: s } }) => {
      const k = s.kiymetSuresi
      if (!k) return YOK
      return <Rozet ton={k.gun < 0 ? 'kirmizi' : k.dondu ? 'notr' : 'mor'}>{kiymetSuresiMetni(k)}</Rozet>
    },
  }),
  tarihSutunu('sonTarih', 'Son Tarih', (s) => s.sonTarih),
  h.accessor((s) => s.gecenGun ?? undefined, {
    id: 'gecen',
    header: 'Geçen Gün',
    sortUndefined: 'last',
    cell: ({ row: { original: s } }) =>
      s.gecenGun === null ? (
        YOK
      ) : (
        <Rozet ton={KADEME_TON[s.kademe]} title={`Ardiye kademesi: ${KADEME_ARALIK[s.kademe]}`}>
          {s.gecenGun}
        </Rozet>
      ),
  }),
  h.accessor(
    (s) => (s.kalanGun === null ? undefined : s.kalanGun === 'Süresiz' ? Number.MAX_SAFE_INTEGER : s.kalanGun),
    {
      id: 'kalan',
      header: 'Kalan Gün',
      sortDescFirst: false,
      sortUndefined: 'last',
      cell: ({ row: { original: s } }) =>
        s.kalanGun === null ? (
          YOK
        ) : (
          <Rozet ton={kalanGunTonu(s)} title={`Son gün: ${s.sonGun}`}>
            {kalanGunMetni(s)}
          </Rozet>
        ),
    },
  ),
  h.accessor((s) => s.ardiye ?? undefined, {
    id: 'ardiye',
    header: 'Ardiye',
    sortUndefined: 'last',
    cell: ({ row: { original: s } }) =>
      s.ardiye === null ? (
        YOK
      ) : (
        <span className="inline-flex flex-col items-start gap-1" title={`Ardiye kademesi: ${KADEME_ARALIK[s.kademe]}`}>
          <Rozet ton={KADEME_TON[s.kademe]}>{paraYaz(s.ardiye, '₺')}</Rozet>
          <KademeCubugu kademe={s.kademe} />
        </span>
      ),
  }),
  h.accessor((s) => sayiOku(s.arac.fatura) ?? undefined, {
    id: 'fatura',
    header: 'Fatura',
    sortUndefined: 'last',
    cell: ({ row: { original: s } }) => <span className="tabular-nums">{paraYaz(s.arac.fatura, '€')}</span>,
  }),
  h.accessor((s) => s.tse, {
    id: 'tse',
    header: 'TSE',
    cell: ({ row }) => <TseRozeti tse={row.original.tse} />,
  }),
  h.accessor((s) => (!s.acik ? 2 : s.kiymette ? 1 : 0), {
    id: 'durum',
    header: 'Durum',
    cell: ({ row }) => <DurumRozeti satir={row.original} />,
  }),
  // Ayrı sütun olarak çizilmez; yalnızca firma/araç başlığındaki sıralamayı besler.
  h.accessor((s) => (s.acik ? s.eksikler.length : undefined), {
    id: EKSIK,
    enableHiding: false,
    sortDescFirst: true,
    sortUndefined: 'last',
  }),
  h.display({
    id: 'evrak',
    header: 'Evrak',
    cell: ({ row: { original: s } }) => {
      const link = guvenliLink(s.arac.evrakLink)
      if (!link) return YOK
      return (
        <Button asChild variant="ghost" size="icon-sm">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            aria-label={`${s.arac.sasi ?? 'Araç'} evrak klasörünü aç`}
            title="Evrak klasörünü aç"
          >
            <FolderOpen />
          </a>
        </Button>
      )
    },
  }),
])

const VARSAYILAN_GIZLI: SutunGorunurlugu = Object.fromEntries(
  [EKSIK, 'ilkSure', 'ekSure', 'antrepo', 'tescil', 'kiymetVerilis', 'kiymetGelis', 'sonTarih', 'fatura'].map((id) => [id, false]),
)

const BASLANGIC = {
  // En yeni gelen üstte; aynı günde kayıt sırası korunur (portal yeni kaydı başa ekler).
  // Geliş tarihi boş veya okunamayan kayıtlar `sortUndefined: 'last'` ile en altta kalır.
  sorting: [{ id: 'gelis', desc: true }],
  pagination: { pageIndex: 0, pageSize: 15 },
}

interface Props {
  satirlar: AracSatiri[]
  arama: string
  onArama: (s: string) => void
  filtre: Filtre
  onFiltre: (f: Filtre) => void
  yalnizEksik: boolean
  onYalnizEksik: (a: boolean) => void
  eksikSayisi: number
  onSec: (s: AracSatiri) => void
  /** Yalnız yöneticide dolu: verilen araçların CSV metni. */
  csv?: (satirlar: AracSatiri[]) => string
  /** Toplu ardiye seçimi; yalnız yöneticide dolu. Kapalı araç seçilemez. */
  secim?: { secili: (s: AracSatiri) => boolean; degistir: (s: AracSatiri) => void }
}

export function AracTablosu({
  satirlar, arama, onArama, filtre, onFiltre, yalnizEksik, onYalnizEksik, eksikSayisi, onSec, csv, secim,
}: Props) {
  const [sutunSecimi, setSutunSecimi] = useSutunSecimi()
  const columnVisibility = useMemo(
    () => ({ ...VARSAYILAN_GIZLI, ...sutunSecimi, [EKSIK]: false, firma: true, sasi: true }),
    [sutunSecimi],
  )
  const table = useTable({
    features,
    columns,
    data: satirlar,
    initialState: BASLANGIC,
    state: { columnVisibility },
    getRowId: (s) => s.id,
    enableSortingRemoval: false,
    // Canlı veri güncellemesi kullanıcıyı ilk sayfaya atmasın.
    autoResetPageIndex: false,
  })
  const { setPageIndex } = table

  useEffect(() => setPageIndex(0), [arama, filtre, yalnizEksik, setPageIndex])

  const { pageIndex, pageSize } = table.state.pagination
  const sayfaSayisi = Math.max(1, Math.ceil(satirlar.length / pageSize))
  useEffect(() => {
    if (pageIndex >= sayfaSayisi) setPageIndex(sayfaSayisi - 1)
  }, [pageIndex, sayfaSayisi, setPageIndex])

  const filtreli = arama !== '' || filtre !== VARSAYILAN_FILTRE || yalnizEksik
  const ilk = satirlar.length ? pageIndex * pageSize + 1 : 0
  const son = Math.min(satirlar.length, (pageIndex + 1) * pageSize)

  return (
    <section aria-label="Araçlar" className="min-w-0 rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={arama}
            onChange={(e) => onArama(e.target.value)}
            placeholder="Şasi, firma, marka, beyanname ara"
            aria-label="Tabloda ara"
            className="pl-8"
          />
        </div>
        <Select value={filtre} onValueChange={(v) => onFiltre(v as Filtre)}>
          <SelectTrigger className="w-52" aria-label="Durum filtresi">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTRELER.map((f) => (
              <SelectItem key={f.deger} value={f.deger}>
                {f.etiket}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant={yalnizEksik ? 'default' : 'outline'}
          aria-pressed={yalnizEksik}
          disabled={filtre === 'kapali'}
          onClick={() => onYalnizEksik(!yalnizEksik)}
        >
          <FileWarning /> Eksik Evraklı <span className="tabular-nums opacity-75">{eksikSayisi}</span>
        </Button>
        {filtreli && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onArama('')
              onFiltre(VARSAYILAN_FILTRE)
              onYalnizEksik(false)
            }}
          >
            <X /> Temizle
          </Button>
        )}
        {csv && satirlar.length > 0 && (
          <Button asChild variant="outline" size="sm">
            {/* Metin yalnız tıklanınca üretilir. */}
            <a href="#/gelen" download="tse-hazirlik.csv" onClick={(e) => { e.currentTarget.href = csvAdresi(csv(satirlar)) }}>
              <Download /> CSV indir
            </a>
          </Button>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 xl:ml-auto">
          <KademeLejanti />
          <SutunMenusu
            sutunlar={table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => ({
              id: c.id,
              ad: String(c.columnDef.header),
              acik: c.getIsVisible(),
            }))}
            onDegistir={(id, acik) => {
              setSutunSecimi({ ...sutunSecimi, [id]: acik })
              // Gizlenen sütuna göre sıralı kalırsa liste nedensiz karışık görünür.
              if (!acik && table.state.sorting.some((x) => x.id === id)) table.setSorting(BASLANGIC.sorting)
            }}
            onSifirla={() => setSutunSecimi({})}
          />
        </div>
      </div>

      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((g) => (
            <TableRow key={g.id} className="hover:bg-transparent">
              {g.headers.map((baslik) => {
                const eksik = baslik.column.id === 'firma' ? table.getColumn(EKSIK) : undefined
                const yon = baslik.column.getIsSorted() || (eksik?.getIsSorted() ?? false)
                return (
                  <TableHead
                    key={baslik.id}
                    aria-sort={yon === 'asc' ? 'ascending' : yon === 'desc' ? 'descending' : undefined}
                    className={cn('text-xs text-muted-foreground first:pl-4', SABIT)}
                  >
                    {baslik.column.getCanSort() ? (
                      <SiralaDugmesi
                        yon={baslik.column.getIsSorted()}
                        onClick={baslik.column.getToggleSortingHandler()}
                      >
                        <table.FlexRender header={baslik} />
                      </SiralaDugmesi>
                    ) : (
                      <table.FlexRender header={baslik} />
                    )}
                    {eksik && (
                      <SiralaDugmesi
                        yon={eksik.getIsSorted()}
                        onClick={eksik.getToggleSortingHandler()}
                        title="Eksik evrak sayısına göre sırala"
                        className="ml-3"
                      >
                        Eksik evrak
                      </SiralaDugmesi>
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow
              key={row.id}
              tabIndex={0}
              onClick={() => onSec(row.original)}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onSec(row.original)
                }
              }}
              className="cursor-pointer outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className={cn('py-2.5 first:pl-4', SABIT)}>
                  {secim && cell.column.id === 'firma' ? (
                    <div className="flex items-start gap-1">
                      {row.original.acik ? (
                        <label className="-my-2 -ml-3 grid size-11 shrink-0 cursor-pointer place-items-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            className="size-4 cursor-pointer accent-primary"
                            checked={secim.secili(row.original)}
                            onChange={() => secim.degistir(row.original)}
                            onKeyDown={(e) => e.stopPropagation()}
                            aria-label={`${row.original.arac.sasi || aracAdi(row.original) || 'Araç'} ardiye için seç`}
                          />
                        </label>
                      ) : <span className="-ml-3 size-11 shrink-0" />}
                      <table.FlexRender cell={cell} />
                    </div>
                  ) : <table.FlexRender cell={cell} />}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {satirlar.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={table.getVisibleLeafColumns().length} className="h-32 text-center text-muted-foreground">
                {filtreli ? 'Bu arama ve filtreye uyan araç yok.' : 'Henüz araç kaydı yok.'}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between gap-2 border-t p-3 text-sm text-muted-foreground">
        <span className="tabular-nums" aria-live="polite">
          {ilk}–{son} / {satirlar.length} araç
        </span>
        <div className="flex items-center gap-2">
          <span className="tabular-nums">
            Sayfa {pageIndex + 1} / {sayfaSayisi}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Önceki sayfa"
            disabled={pageIndex === 0}
            onClick={() => setPageIndex(pageIndex - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Sonraki sayfa"
            disabled={pageIndex + 1 >= sayfaSayisi}
            onClick={() => setPageIndex(pageIndex + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </section>
  )
}
