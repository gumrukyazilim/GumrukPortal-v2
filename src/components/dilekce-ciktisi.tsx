import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { dilekceBloklari, dosyaAdiTemiz } from '@/lib/dilekce-baski'
import { useYazdirma } from '@/lib/yazdir'
import { YazdirmaYardimi } from './yazdirma-yardimi'

interface Cikti { metin: string; antet?: string }

/** A4 dikey dilekçe; yalnız baskıda görünür. */
function DilekceBaskisi({ metin, antet }: Cikti) {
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
  const { cikti, yardim, yazdir } = useYazdirma<Cikti>()
  const [antet, setAntet] = useState('')
  const [hata, setHata] = useState(false)
  // Antet tıklamadan önce hazır olmalı: yazdırma dokunuşun içinde, beklemeden yapılır.
  useEffect(() => {
    if (!antetli) return
    let iptal = false
    import('@/assets/samnu_gt_antet.png?inline')
      .then((m) => { if (!iptal) { setAntet(m.default); setHata(false) } })
      .catch(() => { if (!iptal) setHata(true) })
    return () => { iptal = true }
  }, [antetli])
  const ad = dosyaAdiTemiz(dosyaAdi)

  return (
    <>
      <Button
        type="button" variant="outline" size="sm" disabled={!metin.trim() || (antetli && !antet)}
        onClick={() => yazdir({ metin, antet: antetli ? antet : undefined }, ad)}
      >
        <Printer /> Yazdır / PDF Kaydet
      </Button>
      {antetli && hata && <p role="alert" className="w-full text-xs text-red-700 dark:text-red-300">Antet görseli yüklenemedi; sayfayı yenileyip tekrar deneyin.</p>}
      {/* Görsel baskıdan önce çözülsün diye ekran dışında tutulur. */}
      {antetli && antet && <div aria-hidden className="pointer-events-none fixed top-0 -left-[9999px] size-px" style={{ backgroundImage: `url(${antet})` }} />}
      {yardim && <YazdirmaYardimi metin={metin} ad={ad} />}
      {cikti && <DilekceBaskisi {...cikti} />}
    </>
  )
}
