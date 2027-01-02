import { useEffect, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { FileText, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { AracSatiri } from '@/lib/arac'
import { paraYaz, tarihYaz } from '@/lib/bicim'
import { odemesizCikisMetni, odemesizCikisRaporu, type CikisRaporu, type CikisSatiri } from '@/lib/odemesiz-cikis'
import type { CariHareket } from '@/lib/tipler'
import { useYazdirma } from '@/lib/yazdir'
import { YazdirmaYardimi } from './yazdirma-yardimi'

/** A4 yatay, 7 mm kenar: basılabilir alan 283 × 196 mm (96 dpi piksel karşılığı yükseklik). */
const EN = '283mm'
const BOY_PX = (196 * 96) / 25.4

const HUCRE = { border: '1px solid #cbd5e1', padding: '2px 5px', verticalAlign: 'top' } as const
const para = (n: number, birim: '€' | '₺') => (Math.abs(n) < 0.005 ? '—' : paraYaz(n, birim, true))
const eksik = <span style={{ color: '#b91c1c' }}>eksik</span>

function Tablo({ satirlar }: { satirlar: CikisSatiri[] }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '8pt' }}>
      <thead>
        <tr style={{ background: '#f1f5f9' }}>
          {['#', 'Firma', 'Şasi', 'Araç', 'Kayıt tarihi', 'Çıkış tarihi', 'Gümrük (€)', 'TSE (₺)', 'Not'].map((b) => (
            <th key={b} style={{ ...HUCRE, textAlign: 'left', whiteSpace: 'nowrap' }}>{b}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {satirlar.map((s, i) => (
          <tr key={s.id}>
            <td style={HUCRE}>{i + 1}</td>
            <td style={HUCRE}>{s.firma}</td>
            <td style={{ ...HUCRE, fontFamily: 'Consolas,monospace', overflowWrap: 'anywhere' }}>{s.sasi || eksik}</td>
            <td style={HUCRE}>{s.arac || '—'}</td>
            <td style={HUCRE}>{s.kayitTarihi || eksik}</td>
            <td style={HUCRE}>{s.cikisTarihi || eksik}</td>
            <td style={{ ...HUCRE, textAlign: 'right', whiteSpace: 'nowrap' }}>{para(s.g, '€')}</td>
            <td style={{ ...HUCRE, textAlign: 'right', whiteSpace: 'nowrap' }}>{para(s.t, '₺')}</td>
            <td style={HUCRE}>{s.notlar.join(' · ')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Sayfa({ rapor, firma, bugun, ref, olcek }: {
  rapor: CikisRaporu
  firma: string
  bugun: Date
  ref?: Ref<HTMLDivElement>
  olcek?: number
}) {
  return (
    <div ref={ref} style={{ width: EN, zoom: olcek, background: '#fff', color: '#000', lineHeight: 1.25, fontFamily: "'Segoe UI',Arial,sans-serif", textAlign: 'left' }}>
      <div style={{ fontSize: '12pt', fontWeight: 800 }}>CARİ HESAP LİSTESİ</div>
      <div style={{ fontSize: '8.5pt', marginBottom: 6 }}>{firma || 'Tüm firmalar'} · {tarihYaz(bugun)}</div>
      <div style={{ fontSize: '9.5pt', fontWeight: 700, marginBottom: 5 }}>
        {rapor.aracSayisi} araç · {rapor.firmaSayisi} firma · Toplam {para(rapor.toplam.g, '€')} gümrük, {para(rapor.toplam.t, '₺')} TSE
      </div>
      {rapor.kesin.length ? <Tablo satirlar={rapor.kesin} /> : <p style={{ fontSize: '9pt' }}>Ödemesiz çıkışı kesin olan kayıt yok.</p>}
      {rapor.belirsiz.length > 0 && (
        <>
          <h3 style={{ margin: '10px 0 3px', fontSize: '9pt', fontWeight: 800, color: '#b91c1c' }}>
            UYARI: eksik veya belirsiz {rapor.belirsiz.length} kayıt (yukarıdaki toplama girmez)
          </h3>
          <Tablo satirlar={rapor.belirsiz} />
        </>
      )}
    </div>
  )
}

interface Props {
  cari: Record<string, CariHareket[]>
  araclar: AracSatiri[]
  bugun: Date
  /** Verilirse rapor bu firmaya süzülü açılır. */
  ilkFirma?: string
}

function Onizleme({ cari, araclar, bugun, ilkFirma = '' }: Props) {
  const [firma, setFirma] = useState(ilkFirma)
  const { cikti, yardim, yazdir } = useYazdirma<{ rapor: CikisRaporu; firma: string; olcek: number }>()
  const sayfa = useRef<HTMLDivElement>(null)
  const rapor = odemesizCikisRaporu(cari, araclar, firma)

  // İçerik A4'ten uzunsa çıktı küçültülür; her zaman tek sayfa.
  const yazdirTikla = () => yazdir(
    { rapor, firma, olcek: Math.min(1, BOY_PX / (sayfa.current?.offsetHeight || BOY_PX)) }, 'Cari Hesap Listesi',
  )
  const [kucuk, setKucuk] = useState(false)
  useEffect(() => setKucuk((sayfa.current?.offsetHeight ?? 0) * 0.6 > BOY_PX), [firma, cari])

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={firma} onChange={(e) => setFirma(e.target.value)} aria-label="Cari Hesap Listesi firması"
          className="h-8 rounded-lg border bg-background px-2 text-sm"
        >
          <option value="">Tüm firmalar</option>
          {Object.keys(cari).sort((a, b) => a.localeCompare(b, 'tr')).map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <Button type="button" size="sm" onClick={yazdirTikla}><Printer /> Yazdır / PDF Kaydet</Button>
      </div>
      {yardim && <YazdirmaYardimi metin={odemesizCikisMetni(rapor, firma, bugun)} ad="Cari Hesap Listesi" />}
      {kucuk && (
        <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Liste uzun; tek sayfaya sığması için yazı çok küçülecek. Firma seçerek daraltabilirsiniz.
        </p>
      )}
      <div className="min-h-0 overflow-auto rounded-lg border bg-white p-3">
        <div className="mx-auto w-fit"><Sayfa rapor={rapor} firma={firma} bugun={bugun} ref={sayfa} /></div>
      </div>
      {cikti && createPortal(
        <div className="yazdirma-alani">
          <style>{'@page { size: A4 landscape; margin: 7mm } .yazdirma-alani * { -webkit-print-color-adjust: exact; print-color-adjust: exact }'}</style>
          <Sayfa rapor={cikti.rapor} firma={cikti.firma} bugun={bugun} olcek={cikti.olcek} />
        </div>,
        document.body,
      )}
    </>
  )
}

/** Salt okunur; yalnız yönetici sayfası olan Cari Kartlar'da bulunur. */
export function OdemesizCikisRaporu(props: Props) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm"><FileText /> Cari Hesap Listesi</Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-[min(70rem,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle>Cari Hesap Listesi</DialogTitle>
          <DialogDescription>Salt okunur. Aracı çıkmış, borcu kapanmamış kayıtlar; kısmi tahsilat düşülür, kullanılmamış ön ödeme düşülmez.</DialogDescription>
        </DialogHeader>
        <Onizleme {...props} />
      </DialogContent>
    </Dialog>
  )
}
