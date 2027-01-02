import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { degisiklikYazisi, geriAlinabilir, gunlukDurumlari, DURUM_ADI, yaz } from '@/lib/gunluk'
import type { Duzenle } from '@/data/kaynak'
import { evrakDurumlari, TSE_ETIKET, type AracSatiri, type TseDurum } from '@/lib/arac'
import { tarihOku, tarihYaz } from '@/lib/bicim'
import {
  alanAdi, degerOku, degistir, NOT_SINIRI, etiketle, geriAl, sasiAnahtari, sonradanDegisen, TARIH_ALANLARI,
  SABLON_GTIP, sablonGtipOnerisi,
  type Degerler, type DegisiklikKaydi,
} from '@/lib/duzenle'
import { Bolum } from './detay'

const iki = (n: number) => String(n).padStart(2, '0')
/** <input type="date"> biçimi. */
const girdiTarihi = (ham: unknown) => {
  const d = tarihOku(ham)
  return d ? `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}` : ''
}
const portalTarihi = (girdi: string) => (girdi ? tarihYaz(tarihOku(girdi)) : '')

interface Bekleyen {
  baslik: string
  eski: string
  yeni: string
  uygula: Parameters<Duzenle>[0]
}

export function DuzenleSekmesi({ satir, duzenle, gunluk }: {
  satir: AracSatiri
  duzenle: Duzenle
  gunluk: Record<string, DegisiklikKaydi> | null
}) {
  const d = satir.arac
  const sasi = String(d.sasi ?? '')
  const anahtar = sasiAnahtari(sasi)
  const [girdiler, setGirdiler] = useState<Record<string, string>>({})
  const [bekleyen, setBekleyen] = useState<Bekleyen | null>(null)
  const [mesaj, setMesaj] = useState<{ hata: boolean; metin: string } | null>(null)
  const [mesgul, setMesgul] = useState(false)

  if (anahtar.length < 6) return <p className="p-5 text-muted-foreground">Şasi numarası olmayan araç düzenlenemez.</p>

  const onayla = async () => {
    if (!bekleyen) return
    setMesgul(true)
    setMesaj(null)
    try {
      await duzenle(bekleyen.uygula)
      setMesaj({ hata: false, metin: 'Kaydedildi.' })
      setGirdiler({})
    } catch (e) {
      setMesaj({ hata: true, metin: e instanceof Error ? e.message : String(e) })
    }
    setBekleyen(null)
    setMesgul(false)
  }

  const iste = (baslik: string, yeni: Degerler, eskiYazi: string, yeniYazi: string) => {
    // Ekranda görülen değerler onay istendiği anda sabitlenir.
    const gorulen: Degerler = Object.fromEntries(Object.keys(yeni).map((y) => [y, degerOku(d, y)]))
    setMesaj(null)
    setBekleyen({ baslik, eski: eskiYazi, yeni: yeniYazi, uygula: (depo, kim) => degistir(depo, { sasi, yeni, gorulen }, kim) })
  }

  const kayitlar = Object.entries(gunluk ?? {})
    .filter(([, k]) => k.sasi === anahtar && !k.gonderici)
    .sort(([, a], [, b]) => b.t - a.t)

  const durumlar = gunlukDurumlari(gunluk ?? {})
  const eskiNot = String(d.not ?? '')
  const yeniNot = girdiler.not ?? eskiNot
  const ezilen = sonradanDegisen(d, kayitlar.map(([, k]) => k))
  const gtipOnerisi = sablonGtipOnerisi(d)

  return (
    <>
      {(bekleyen || mesaj) && (
        <div className="sticky top-0 z-10 border-b bg-popover px-5 py-3" role="status">
          {bekleyen ? (
            <>
              <p><b>{bekleyen.baslik}</b>: {bekleyen.eski} → <b>{bekleyen.yeni}</b></p>
              <div className="mt-2 flex gap-2">
                <Button type="button" size="sm" onClick={() => void onayla()} disabled={mesgul}>
                  {mesgul ? 'Kaydediliyor…' : 'Onayla ve kaydet'}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setBekleyen(null)} disabled={mesgul}>Vazgeç</Button>
              </div>
            </>
          ) : (
            <p className={mesaj!.hata ? 'text-red-700 dark:text-red-300' : ''}>{mesaj!.metin}</p>
          )}
        </div>
      )}

      {ezilen.length > 0 && (
        <p className="border-b bg-amber-50 px-5 py-3 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          v2'de yapılan değişiklik eski değerine dönmüş: {ezilen.map(alanAdi).join(', ')}. Portalda eski bir sekme kaydetmiş olabilir.
        </p>
      )}

      <Bolum baslik="Tarihler">
        <div className="grid gap-2">
          {Object.entries(TARIH_ALANLARI).map(([yol, ad]) => {
            const simdiki = girdiTarihi(degerOku(d, yol))
            const girdi = girdiler[yol] ?? simdiki
            return (
              <div key={yol} className="flex items-center gap-2">
                <label htmlFor={`alan-${yol}`} className="w-32 shrink-0 text-muted-foreground">{ad}</label>
                <Input id={`alan-${yol}`} type="date" min="2000-01-01" max="2099-12-31" value={girdi}
                  onChange={(e) => setGirdiler({ ...girdiler, [yol]: e.target.value })} />
                <Button type="button" size="sm" variant="outline" disabled={girdi === simdiki || mesgul || (yol === 'tarih' && !girdi)}
                  onClick={() => iste(ad, { [yol]: portalTarihi(girdi) }, yaz(tarihYaz(tarihOku(degerOku(d, yol)))), yaz(portalTarihi(girdi)))}>
                  Kaydet
                </Button>
              </div>
            )
          })}
        </div>
      </Bolum>

      <Bolum baslik="Not">
        <Textarea aria-label="Araç notu" maxLength={NOT_SINIRI} value={yeniNot} onChange={(e) => setGirdiler({ ...girdiler, not: e.target.value })} />
        <Button type="button" size="sm" variant="outline" className="mt-2" disabled={yeniNot === eskiNot || mesgul}
          onClick={() => iste('Not', { not: yeniNot }, yaz(eskiNot), yaz(yeniNot))}>
          Notu kaydet
        </Button>
      </Bolum>

      <Bolum baslik="TSE durumu">
        <div className="flex flex-wrap gap-2">
          {([0, 1, 2] as TseDurum[]).map((t) => (
            <Button key={t} type="button" size="sm" variant={satir.tse === t ? 'default' : 'outline'} aria-pressed={satir.tse === t}
              disabled={satir.tse === t || mesgul}
              onClick={() => iste('TSE durumu', { 'evrakler/TSE': t }, TSE_ETIKET[satir.tse], TSE_ETIKET[t])}>
              {TSE_ETIKET[t]}
            </Button>
          ))}
        </div>
      </Bolum>

      {gtipOnerisi && (
        <Bolum baslik="TSE şablon GTİP">
          <p className="mb-2">Şablonda <b>{yaz(degerOku(d, SABLON_GTIP))}</b>, asıl GTİP <b>{String(d.gtip)}</b>.</p>
          <Button type="button" size="sm" variant="outline" disabled={mesgul}
            onClick={() => iste('TSE şablon GTİP', { [SABLON_GTIP]: gtipOnerisi }, yaz(degerOku(d, SABLON_GTIP)), gtipOnerisi)}>
            Şablonu asıl GTİP ile eşitle
          </Button>
        </Bolum>
      )}

      <Bolum baslik="Evrak rozetleri (dokununca tamam / eksik)">
        <div className="flex flex-wrap gap-2">
          {evrakDurumlari(d).map((e) => (
            <Button key={e.tip} type="button" size="sm" variant={e.tamam ? 'default' : 'outline'} aria-pressed={e.tamam} disabled={mesgul}
              onClick={() => iste(e.ad, { [`evrakler/${e.tip}`]: !e.tamam, [`evraklerManuel/${e.tip}`]: !e.tamam }, yaz(e.tamam), yaz(!e.tamam))}>
              {e.ad}
            </Button>
          ))}
        </div>
      </Bolum>

      <Bolum baslik="İhtilaf / mahkeme">
        <Button type="button" size="sm" variant="outline" disabled={mesgul}
          onClick={() => {
            const yeni = !satir.ihtilafli
            setMesaj(null)
            setBekleyen({
              baslik: 'İhtilaflı işareti', eski: satir.ihtilafli ? 'var' : 'yok', yeni: yeni ? 'var' : 'yok',
              uygula: (depo, kim) => etiketle(depo, sasi, yeni, kim),
            })
          }}>
          {satir.ihtilafli ? 'İhtilaflı işaretini kaldır' : 'İhtilaflı olarak işaretle'}
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">İşaretli araç açık kalır, "Kritik Ardiye" listesine girmez. Portal bu işareti göstermez.</p>
      </Bolum>

      <Bolum baslik="v2 değişiklik günlüğü">
        {!kayitlar.length && <p className="text-muted-foreground">Bu araçta değişiklik yok.</p>}
        <ul className="grid gap-3">
          {kayitlar.slice(0, 10).map(([id, k]) => (
            <li key={id} className="flex items-start justify-between gap-3 text-xs">
              <div>
                <div>{degisiklikYazisi(k)}</div>
                <div className="text-muted-foreground">
                  {new Date(k.t).toLocaleString('tr-TR')} · {k.kim}
                  {DURUM_ADI[durumlar[id]] && ` · ${DURUM_ADI[durumlar[id]]}`}
                </div>
              </div>
              {geriAlinabilir(k, durumlar[id]) && k.degisen[0]?.yol !== 'ihtilaf' && !k.gelecek && !k.gelen && (
                <Button type="button" size="sm" variant="ghost" disabled={mesgul}
                  onClick={() => {
                    setMesaj(null)
                    setBekleyen({ baslik: 'Geri al', eski: 'bu değişiklik', yeni: 'önceki değer', uygula: (depo, kim) => geriAl(depo, id, kim) })
                  }}>
                  Geri al
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Bolum>
    </>
  )
}
