import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { kucukResim, type KucukResim } from '@/data/onizleme'
import { kisaAd, kodu, turRozeti, type EvrakDosyasi } from '@/lib/evrak-dosyalari'

const ILK = 9

/**
 * Drive'ın hazır önizlemesi; Google oturumu olmayan tarayıcıda (telefon) resim betikten alınır.
 * Dosya herkese açılmaz.
 */
export function Onizleme({ dosya, en, ad, className }: { dosya: EvrakDosyasi; en: number; ad: string; className?: string }) {
  const { id } = dosya
  const [hata, setHata] = useState(false)
  const [yedek, setYedek] = useState<KucukResim | null>(null)
  useEffect(() => {
    if (!hata) return
    let iptal = false
    void kucukResim(id, en).then((r) => {
      if (!iptal) setYedek(r)
    })
    return () => {
      iptal = true
    }
  }, [hata, id, en])
  if (yedek) return <img src={`data:image/${yedek.tip};base64,${yedek.veri}`} alt={ad} className={className} />
  if (hata) {
    return (
      <span className="grid size-full place-content-center justify-items-center gap-1 overflow-hidden text-center text-muted-foreground">
        <span className="max-w-full truncate rounded border px-1 text-[10px] font-medium uppercase">{turRozeti(dosya)}</span>
        <span className="text-[9px] tabular-nums">{kodu(id)}</span>
      </span>
    )
  }
  return (
    <img
      src={`https://drive.google.com/thumbnail?id=${id}&sz=w${en}`}
      alt={ad}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setHata(true)}
      className={className}
    />
  )
}

/** Küçük önizlemeler; tıklanınca büyür, ok tuşlarıyla gezilir. */
export function EvrakGalerisi({ dosyalar, sasi }: { dosyalar: EvrakDosyasi[]; sasi?: string }) {
  const [tumu, setTumu] = useState(false)
  const [sira, setSira] = useState(0)
  const [acik, setAcik] = useState(false)
  const secili = dosyalar[sira]
  const git = (n: number) => setSira((s) => (s + n + dosyalar.length) % dosyalar.length)

  if (!dosyalar.length) return <p className="text-xs text-muted-foreground">Kayda bağlı taranmış evrak yok.</p>
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {(tumu ? dosyalar : dosyalar.slice(0, ILK)).map((x, i) => (
          <li key={x.id} className="min-w-0">
            <button
              type="button"
              title={x.ad}
              aria-label={`${x.ad}, büyüt`}
              onClick={() => {
                setSira(i)
                setAcik(true)
              }}
              className="block aspect-3/4 w-full cursor-zoom-in overflow-hidden rounded-lg border bg-muted outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Onizleme dosya={x} en={300} ad="" className="size-full object-cover object-top" />
            </button>
            <p className="mt-1 line-clamp-2 text-[11px] break-all text-muted-foreground">{kisaAd(x.ad, sasi)}</p>
          </li>
        ))}
      </ul>
      {dosyalar.length > ILK && (
        <Button type="button" variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setTumu((t) => !t)}>
          {tumu ? 'Daha az göster' : `Tümünü göster (${dosyalar.length})`}
        </Button>
      )}

      <Dialog open={acik} onOpenChange={setAcik}>
        <DialogContent
          className="flex h-[92svh] w-[calc(100%-1rem)] max-w-none flex-col gap-3 p-3 sm:max-w-4xl"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') git(1)
            if (e.key === 'ArrowLeft') git(-1)
          }}
        >
          <div className="min-w-0 pr-10">
            <DialogTitle className="truncate text-sm">{secili?.ad}</DialogTitle>
            <DialogDescription className="text-xs">{sira + 1} / {dosyalar.length} · yalnızca ilk sayfa görünür</DialogDescription>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center overflow-auto rounded-lg bg-muted">
            {secili && <Onizleme key={secili.id} dosya={secili} en={1600} ad={secili.ad} className="max-h-full max-w-full object-contain" />}
          </div>
          {secili && (
            <div className="flex items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={() => git(-1)} aria-label="Önceki evrak"><ChevronLeft /></Button>
              <Button asChild>
                <a href={`https://drive.google.com/file/d/${secili.id}/view`} target="_blank" rel="noopener noreferrer">
                  Tamamını Drive'da aç <ExternalLink />
                </a>
              </Button>
              <Button type="button" variant="outline" onClick={() => git(1)} aria-label="Sonraki evrak"><ChevronRight /></Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
