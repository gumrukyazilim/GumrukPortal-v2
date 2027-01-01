import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { ClipboardList, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { gtipTarifesiOku } from '@/data/kaynak'
import { beyannameKarti, kartMetni, type BankaListesi, type Kart, type KartAlani } from '@/lib/beyanname-karti'
import { sasiTemizle } from '@/lib/bicim'
import { tarifeHazirla } from '@/lib/gtip-oneri'
import type { Arac } from '@/lib/tipler'
import { KopyalaDugmesi } from './kopyala-dugmesi'

/** A4 dikey, 7 mm kenar: basılabilir alan 196 × 283 mm (96 dpi piksel karşılığı yükseklik). */
const EN = '196mm'
const BOY_PX = (283 * 96) / 25.4

const CIZGI = '1px solid #cbd5e1'

function Hucre({ a }: { a: KartAlani }) {
  return (
    <div style={{ display: 'flex', minWidth: 0, gridColumn: a.genis ? 'span 2' : undefined, borderRight: CIZGI, borderBottom: CIZGI }}>
      <div style={{ flex: a.genis ? '0 0 19%' : '0 0 38%', background: '#f8fafc', borderRight: CIZGI, padding: '2px 5px', fontSize: '7.8pt', fontWeight: 600, display: 'flex', alignItems: 'center' }}>{a.ad}</div>
      <div style={{ flex: 1, minWidth: 0, padding: '2px 5px', fontSize: '8.8pt', fontWeight: 700, overflowWrap: 'anywhere', alignSelf: 'center' }}>
        {a.deger}
        {a.eksik && <span style={{ marginLeft: a.deger ? 4 : 0, fontSize: '7pt', color: '#b91c1c', border: '1px solid #b91c1c', borderRadius: 3, padding: '0 3px' }}>eksik</span>}
        {a.not && <div style={{ fontSize: '6.8pt', fontWeight: 500, lineHeight: 1.2, color: a.uyari ? '#b45309' : '#475569' }}>{a.uyari ? '⚠ ' : ''}{a.not}</div>}
      </div>
    </div>
  )
}

const IZGARA: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', borderTop: CIZGI, borderLeft: CIZGI }

function KartSayfasi({ kart, ref, olcek }: { kart: Kart; ref?: Ref<HTMLDivElement>; olcek?: number }) {
  return (
    <div ref={ref} style={{ width: EN, zoom: olcek, background: '#fff', color: '#000', lineHeight: 1.25, fontFamily: "'Segoe UI',Arial,sans-serif", textAlign: 'left' }}>
      <div style={{ fontSize: '11pt', fontWeight: 800, marginBottom: 4 }}>BEYANNAME İŞ EMRİ / ÖZET KARTI</div>
      {kart.bolumler.map((b, i) => (
        <section key={b.baslik} style={{ marginBottom: 5 }}>
          <h3 style={{ margin: '0 0 2px', fontSize: '8.5pt', fontWeight: 800, textTransform: 'uppercase' }}>{b.baslik}</h3>
          <div style={IZGARA}>
            {b.alanlar.map((a) => <Hucre key={a.ad} a={a} />)}
            {i === 3 && kart.transferler.flatMap((t, n) => [
              <Hucre key={`id-${n}`} a={{ ad: `Transfer ${n + 1} · Belge ID`, deger: t.belgeId, eksik: !t.belgeId }} />,
              <Hucre key={`tutar-${n}`} a={{ ad: 'Transfer Tutar & Tarih', deger: t.tutar, eksik: !t.tutar, not: t.not }} />,
            ])}
          </div>
        </section>
      ))}
    </div>
  )
}

function KartOnizleme({ arac, vergiNo }: { arac: Arac; vergiNo: string }) {
  const [bankaListesi, setBankaListesi] = useState<BankaListesi | null>(null)
  const [olcek, setOlcek] = useState<number | null>(null)
  const sayfa = useRef<HTMLDivElement>(null)
  const [tarife, setTarife] = useState<Map<string, string>>()
  const kart = beyannameKarti(arac, { vergiNo, bankaListesi, tarife })
  const dosyaAdi = `BEYANNAME_IS_EMRI_${sasiTemizle(arac.sasi ?? '') || 'EVRAK'}`

  // Resmî banka kodu listesi büyük olduğu için yalnız kart açılınca yüklenir.
  useEffect(() => {
    let iptal = false
    import('@/data/banka-kodlari.json')
      .then((m) => { if (!iptal) setBankaListesi(m.default) })
      .catch(() => {
        // Liste alınamazsa banka adı transfer kaydından yazılır ya da "eksik" görünür.
      })
    return () => { iptal = true }
  }, [])

  // GTİP açıklaması için; boş tablo "okunamadı" notu demektir.
  useEffect(() => {
    let iptal = false
    gtipTarifesiOku()
      .then((s) => { if (!iptal) setTarife(tarifeHazirla(s)) })
      .catch(() => { if (!iptal) setTarife(new Map()) })
    return () => { iptal = true }
  }, [])

  // İçerik A4'ten uzunsa çıktı küçültülür; her zaman tek sayfa.
  const yazdir = () => setOlcek(Math.min(1, BOY_PX / (sayfa.current?.offsetHeight || BOY_PX)))

  useLayoutEffect(() => {
    if (olcek === null) return
    const bitti = () => setOlcek(null)
    const baslik = document.title
    document.title = dosyaAdi
    window.addEventListener('afterprint', bitti)
    window.print()
    return () => {
      window.removeEventListener('afterprint', bitti)
      document.title = baslik
    }
  }, [olcek, dosyaAdi])

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={yazdir}><Printer /> Yazdır / PDF Kaydet</Button>
        <KopyalaDugmesi metin={kartMetni(kart)} ad="Metin Kopyala" />
      </div>
      {kart.eksikler.length > 0 && (
        <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {kart.eksikler.length} alan eksik: {kart.eksikler.join(', ')}
        </p>
      )}
      <div className="min-h-0 overflow-auto rounded-lg border bg-white p-3">
        <div className="mx-auto w-fit"><KartSayfasi kart={kart} ref={sayfa} /></div>
      </div>
      {olcek !== null && createPortal(
        <div className="yazdirma-alani">
          <style>{'@page { size: A4 portrait; margin: 7mm } .yazdirma-alani * { -webkit-print-color-adjust: exact; print-color-adjust: exact }'}</style>
          <KartSayfasi kart={kart} olcek={olcek} />
        </div>,
        document.body,
      )}
    </>
  )
}

/** Yalnız yöneticiye gösterilir; salt okunurdur. */
export function BeyannameKarti({ arac, vergiNo }: { arac: Arac; vergiNo: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm"><ClipboardList /> Beyanname Kartı</Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[92vh] flex-col gap-3 sm:max-w-[min(52rem,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle>Beyanname İş Emri / Özet Kartı</DialogTitle>
          <DialogDescription>Salt okunur. Eksik alanları kayıtta düzeltince kart kendiliğinden güncellenir.</DialogDescription>
        </DialogHeader>
        <KartOnizleme arac={arac} vergiNo={vergiNo} />
      </DialogContent>
    </Dialog>
  )
}
