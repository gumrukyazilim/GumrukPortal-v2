import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dilekceBloklari, dosyaAdiTemiz } from '@/lib/dilekce-baski'

interface Cikti { metin: string; dosyaAdi: string; antet?: string }

/** A4 dikey dilekçe. Sayfaya girince yazdırma penceresi açılır, kapanınca kaldırılır. */
function DilekceBaskisi({ metin, dosyaAdi, antet, onBitti }: Cikti & { onBitti: () => void }) {
  useEffect(() => {
    const baslik = document.title
    document.title = dosyaAdi
    window.addEventListener('afterprint', onBitti)
    // Antet görselinin çözülmesi için kısa bekleme (portal da 300 ms bekler).
    const bekle = setTimeout(() => window.print(), antet ? 300 : 0)
    return () => {
      clearTimeout(bekle)
      window.removeEventListener('afterprint', onBitti)
      document.title = baslik
    }
  }, [dosyaAdi, antet, onBitti])

  return createPortal(
    <div className={`yazdirma-alani dilekce-baski${antet ? ' antetli' : ''}`}>
      <style>{'@page { size: A4 portrait; margin: 0 }'}</style>
      {antet && <div className="dilekce-antet" style={{ backgroundImage: `url(${antet})` }} />}
      {/* thead/tfoot her sayfada tekrarlanır: sayfa kenarı 0 iken ikinci sayfa da boşluklu kalır. */}
      <table>
        <thead><tr><td className="ust" /></tr></thead>
        <tfoot><tr><td className="alt" /></tr></tfoot>
        <tbody><tr><td>
          <div className="ilk" />
          {dilekceBloklari(metin).map((b, i) => (
            <div key={i} className={b.tur}>{b.tur === 'imza' ? <div>{b.metin}</div> : b.metin}</div>
          ))}
        </td></tr></tbody>
      </table>
    </div>,
    document.body,
  )
}

export function YazdirDugmesi({ metin, dosyaAdi, antetli }: { metin: string; dosyaAdi: string; antetli: boolean }) {
  // Tıklandığı andaki metin: kutu sonradan değişse de ikinci pencere açılmaz.
  const [cikti, setCikti] = useState<Cikti | null>(null)
  const [uyari, setUyari] = useState('')
  const bitti = useCallback(() => setCikti(null), [])

  const yazdir = async () => {
    setUyari('')
    let antet: string | undefined
    if (antetli) {
      try {
        antet = (await import('@/assets/samnu_gt_antet.png?inline')).default
      } catch {
        return setUyari('Antet görseli yüklenemedi; sayfayı yenileyip tekrar deneyin.')
      }
    }
    setCikti({ metin, dosyaAdi: dosyaAdiTemiz(dosyaAdi), antet })
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" disabled={!metin.trim()} onClick={() => void yazdir()}>
        <Printer /> Yazdır / PDF Kaydet
      </Button>
      {uyari && <p role="alert" className="w-full text-xs text-red-700 dark:text-red-300">{uyari}</p>}
      {cikti && <DilekceBaskisi {...cikti} onBitti={bitti} />}
    </>
  )
}
