import { useEffect, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { sasiTemizle } from '@/lib/bicim'
import { cn } from '@/lib/utils'

type Sonuc = 'bos' | 'tamam' | 'hata'

/** Şasi no: ilk 11 hane yumuşak, son 6 hane kalın; yanında kopyalama düğmesi. */
export function SasiNo({ sasi, className }: { sasi?: string; className?: string }) {
  const [sonuc, setSonuc] = useState<Sonuc>('bos')

  useEffect(() => {
    if (sonuc === 'bos') return
    const t = setTimeout(() => setSonuc('bos'), 1500)
    return () => clearTimeout(t)
  }, [sonuc])

  if (!sasi) return <span className="text-muted-foreground">—</span>

  const temiz = sasiTemizle(sasi)
  const tam = temiz.length === 17

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(temiz)
      setSonuc('tamam')
    } catch {
      setSonuc('hata')
    }
  }

  const Ikon = sonuc === 'tamam' ? Check : sonuc === 'hata' ? X : Copy
  const ipucu = !tam
    ? `Kopyalanamaz: şasi no 17 hane olmalı, kayıtta ${temiz.length} hane var`
    : sonuc === 'tamam'
      ? 'Kopyalandı'
      : sonuc === 'hata'
        ? 'Kopyalanamadı'
        : 'Şasi numarasını kopyala'

  return (
    <span className={cn('inline-flex items-center gap-1 font-mono text-[13px] tracking-wider whitespace-nowrap', className)}>
      {tam ? (
        // Satır içi parçalar aynı taban çizgisine oturur. Flex yapılmadı: elle seçip
        // kopyalarken araya satır sonu girer, 17 hane bölünürdü.
        <span>
          <span className="text-foreground/75">{temiz.slice(0, 11)}</span>
          <span className="text-[1.15em] font-bold text-foreground">{temiz.slice(11)}</span>
        </span>
      ) : (
        <span className="text-foreground">{sasi}</span>
      )}
      {/* Kapalı düğmenin ipucu görünsün ve tıklama satırı açmasın diye sarmalandı. */}
      <span title={ipucu} onClick={(e) => e.stopPropagation()}>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={!tam}
          onClick={kopyala}
          aria-label={tam ? `${temiz} şasi numarasını kopyala` : ipucu}
          className="text-muted-foreground"
        >
          <Ikon className={cn(sonuc === 'tamam' && 'text-emerald-600 dark:text-emerald-400', sonuc === 'hata' && 'text-red-600 dark:text-red-400')} />
        </Button>
      </span>
      <span className="sr-only" role="status">
        {sonuc === 'bos' ? '' : ipucu}
      </span>
    </span>
  )
}
