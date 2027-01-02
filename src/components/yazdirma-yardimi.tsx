import { useEffect, useState } from 'react'
import { Download, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { metinDosyaAdi } from '@/lib/yazdir-yardim'

/** Yazdırma penceresi açılmayan telefonlar için düz metin yedeği; ağ isteği yapmaz. */
export function YazdirmaYardimi({ metin, ad }: { metin: string; ad: string }) {
  const [adres, setAdres] = useState('')
  const [uyari, setUyari] = useState('')
  useEffect(() => {
    // Baştaki BOM: Türkçe harfler her metin uygulamasında doğru açılsın.
    const url = URL.createObjectURL(new Blob(['\uFEFF' + metin], { type: 'text/plain;charset=utf-8' }))
    setAdres(url)
    return () => URL.revokeObjectURL(url)
  }, [metin])

  const paylas = async () => {
    setUyari('')
    try {
      await navigator.share({ title: ad, text: metin })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setUyari('Paylaşılamadı; metni indirin veya kopyalayın.')
    }
  }

  return (
    <div role="status" className="w-full rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      <p>
        <b>Yazdırma penceresi açılmadıysa:</b> telefonun uygulama modu yazdırmayı desteklemiyor olabilir. Portalı Safari
        veya Chrome’da açıp oradan yazdırın. Acil durumda aşağıdan <b>düz metni</b> alabilirsiniz (A4 resmî düzen değildir).
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {'share' in navigator && (
          <Button type="button" variant="outline" size="sm" onClick={() => void paylas()}><Share2 /> Metni paylaş</Button>
        )}
        <Button asChild variant="outline" size="sm">
          <a href={adres} download={metinDosyaAdi(ad)}><Download /> Metin indir</a>
        </Button>
      </div>
      {uyari && <p className="mt-1">{uyari}</p>}
    </div>
  )
}
