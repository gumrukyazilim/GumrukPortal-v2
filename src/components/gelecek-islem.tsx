import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { Duzenle } from '@/data/kaynak'
import { tarihYaz } from '@/lib/bicim'
import { firmaCoz } from '@/lib/gelecek-ekle'
import { aktarmaHatasi, gelecekAktar, gelecekSil } from '@/lib/gelecek-islem'
import type { GelecekArac } from '@/lib/tipler'

/** Silme ve Gelen Araçlar'a aktarma onayı; açıldığı andaki kayıt kopyasıyla çalışır. */
export function GelecekOnay({ tur, kayit, firmalar, bugun, duzenle, onKapat, onBitti }: {
  tur: 'sil' | 'aktar'
  kayit: GelecekArac
  firmalar: string[]
  bugun: Date
  duzenle: Duzenle
  onKapat: () => void
  onBitti: (mesaj: string) => void
}) {
  const [gorulen] = useState(kayit)
  const [hata, setHata] = useState(() => (tur === 'aktar' ? aktarmaHatasi(kayit) ?? '' : ''))
  const [mesgul, setMesgul] = useState(false)
  const ad = [gorulen.marka, gorulen.model].filter(Boolean).join(' ') || 'Araç'
  const firma = firmaCoz(String(gorulen.firma ?? ''), firmalar)

  const onayla = async () => {
    setMesgul(true)
    setHata('')
    try {
      await duzenle((depo, kim) => (tur === 'sil' ? gelecekSil(depo, gorulen, kim) : gelecekAktar(depo, gorulen, kim)))
      onBitti(tur === 'sil'
        ? `${ad} silindi. Geri almak için Değişiklik Günlüğü'nü kullanın.`
        : `${ad} Gelen Araçlar'a aktarıldı.`)
    } catch (e) {
      setHata(e instanceof Error ? e.message : String(e))
      setMesgul(false)
    }
  }

  return (
    <Dialog open onOpenChange={(a) => { if (!a && !mesgul) onKapat() }}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-md">
        <DialogTitle>{tur === 'sil' ? 'Kayıt silinsin mi?' : "Gelen Araçlar'a aktarılsın mı?"}</DialogTitle>
        <DialogDescription>
          {ad} · {gorulen.firma || 'firma yok'} · {gorulen.sasi || 'şasi yok'}
        </DialogDescription>
        {tur === 'sil' ? (
          <p className="text-sm">
            Kayıt Gelecek Araçlar'dan kaldırılır{gorulen.sasi ? ' ve şasi silinenler listesine yazılır' : ''}. Değişiklik Günlüğü'nden geri alınabilir.
          </p>
        ) : (
          <div className="grid gap-2 text-sm">
            <p>Geliş tarihi <strong>bugün ({tarihYaz(bugun)})</strong> yazılır; ardiye bu tarihten hesaplanır.</p>
            {!!firma.ad && firma.yeni && <p className="text-amber-700 dark:text-amber-300">Kayıtlı firma değil; "{firma.ad}" adıyla yeni firma açılır.</p>}
            {!!firma.ad && !firma.yeni && firma.ad !== gorulen.firma && <p>Kayıtlı firmaya yazılır: <strong>{firma.ad}</strong></p>}
            <p className="font-medium">Bu işlem v2'den geri alınamaz.</p>
          </div>
        )}
        {hata && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{hata}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="h-11 sm:h-8" onClick={onKapat} disabled={mesgul}>Vazgeç</Button>
          <Button
            type="button" className="h-11 sm:h-8" variant={tur === 'sil' ? 'destructive' : 'default'}
            disabled={mesgul || (tur === 'aktar' && !!aktarmaHatasi(gorulen))} onClick={() => void onayla()}
          >
            {mesgul ? 'Yazılıyor…' : tur === 'sil' ? 'Sil' : 'Aktar'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
