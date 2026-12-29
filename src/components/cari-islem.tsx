import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Duzenle } from '@/data/kaynak'
import type { AracSatiri } from '@/lib/arac'
import { paraYaz } from '@/lib/bicim'
import { bedeller, type Tutar } from '@/lib/cari'
import {
  bakiye, BenzerHareket, firmaAraclari, girisHatasi, hareketEkle, hareketGeriAl, type CariGiris, type CariKaydi,
} from '@/lib/cari-yaz'
import { geriAlinabilir, gunlukDurumlari } from '@/lib/gunluk'
import type { CariHareket, FirmaMeta } from '@/lib/tipler'
import { Bolum } from './detay'

const ikili = ({ g, t }: Tutar) => `${paraYaz(g, '€', true)} · ${paraYaz(t, '₺', true)}`
const hataMetni = (e: unknown) => (e instanceof Error ? e.message : String(e))
const SECIM = 'h-8 w-full rounded-lg border border-input bg-background px-2 text-sm'

interface Onay { giris: CariGiris; v2Id: string; yineDe: boolean; benzer?: CariHareket }

export function CariHareketEkle({ firma, liste, araclar, meta, duzenle }: {
  firma: string
  liste: CariHareket[]
  araclar: AracSatiri[]
  meta: Record<string, FirmaMeta> | null
  duzenle: Duzenle
}) {
  const [acik, setAcik] = useState(false)
  const [tur, setTur] = useState<CariGiris['tur']>('borc')
  const [aracId, setAracId] = useState('')
  const [aciklama, setAciklama] = useState('')
  const [g, setG] = useState('')
  const [t, setT] = useState('')
  const [onay, setOnay] = useState<Onay | null>(null)
  const [mesaj, setMesaj] = useState<{ hata: boolean; metin: string } | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const secenekler = firmaAraclari(firma, araclar, meta)
  const arac = tur === 'borc' ? secenekler.find((s) => s.id === aracId) : undefined

  const iste = (e: FormEvent) => {
    e.preventDefault()
    const giris: CariGiris = {
      tur, g: Number(g || 0), t: Number(t || 0),
      aciklama: arac ? [arac.arac.marka, arac.arac.model].filter(Boolean).join(' ') || String(arac.arac.sasi) : aciklama,
      sasi: arac ? String(arac.arac.sasi) : '',
    }
    const hata = girisHatasi(giris)
    setMesaj(hata ? { hata: true, metin: hata } : null)
    if (!hata) setOnay({ giris, v2Id: `v2-${crypto.randomUUID()}`, yineDe: false })
  }

  const onayla = async () => {
    if (!onay) return
    setMesgul(true)
    setMesaj(null)
    try {
      await duzenle((depo, kim) => hareketEkle(depo, { firma, giris: onay.giris, v2Id: onay.v2Id, yineDe: onay.yineDe }, kim))
      setMesaj({ hata: false, metin: 'Hareket eklendi.' })
      setOnay(null)
      setG('')
      setT('')
      setAciklama('')
    } catch (e) {
      if (e instanceof BenzerHareket) setOnay({ ...onay, yineDe: true, benzer: e.satir })
      // Panel açık kalır: tekrar deneme aynı `v2Id` ile yapılır, ikinci satır yazılmaz.
      else setMesaj({ hata: true, metin: hataMetni(e) })
    }
    setMesgul(false)
  }

  const once = bakiye(liste)
  const isaret = onay?.giris.tur === 'tahsilat' ? -1 : 1
  const sonra = onay ? { g: once.g + isaret * onay.giris.g, t: once.t + isaret * onay.giris.t } : once

  return (
    <div className="border-b px-5 py-3">
      {!acik ? (
        <Button type="button" size="sm" onClick={() => setAcik(true)}>Hareket ekle</Button>
      ) : onay ? (
        <div role="status" className="grid gap-1 text-sm">
          <p><b>{firma}</b> · {onay.giris.tur === 'borc' ? 'Hizmet borcu' : 'Tahsilat'} · {onay.giris.aciklama || 'Tahsilat'}</p>
          <p>Tutar: <b>{[onay.giris.g && paraYaz(onay.giris.g, '€', true), onay.giris.t && paraYaz(onay.giris.t, '₺', true)].filter(Boolean).join(' · ')}</b></p>
          <p className="text-muted-foreground">Bakiye: {ikili(once)} → <b className="text-foreground">{ikili(sonra)}</b></p>
          {onay.benzer && (
            <p className="text-amber-800 dark:text-amber-200">
              Benzer bir hareket var: {onay.benzer.tarih} · {onay.benzer.aciklama} · {ikili(bedeller(onay.benzer))}. Yine de eklensin mi?
            </p>
          )}
          <div className="mt-1 flex gap-2">
            <Button type="button" size="sm" onClick={() => void onayla()} disabled={mesgul}>
              {mesgul ? 'Kaydediliyor…' : onay.benzer ? 'Yine de ekle' : 'Onayla ve ekle'}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => { setOnay(null); setMesaj(null) }} disabled={mesgul}>Vazgeç</Button>
          </div>
        </div>
      ) : (
        <form className="grid gap-2" onSubmit={iste}>
          <div className="flex gap-2">
            {([['borc', 'Hizmet borcu'], ['tahsilat', 'Tahsilat']] as const).map(([k, ad]) => (
              <Button key={k} type="button" size="sm" variant={tur === k ? 'default' : 'outline'} aria-pressed={tur === k} onClick={() => setTur(k)}>{ad}</Button>
            ))}
            <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={() => setAcik(false)}>Kapat</Button>
          </div>
          {tur === 'borc' && (
            <select aria-label="Araç" className={SECIM} value={aracId} onChange={(e) => setAracId(e.target.value)}>
              <option value="">Araç seçmeden (elle açıklama)</option>
              {secenekler.map((s) => (
                <option key={s.id} value={s.id}>{[s.arac.marka, s.arac.model].filter(Boolean).join(' ')} · {String(s.arac.sasi).slice(-6)}</option>
              ))}
            </select>
          )}
          {!arac && (
            <Input aria-label="Açıklama" maxLength={200} value={aciklama} onChange={(e) => setAciklama(e.target.value)}
              placeholder={tur === 'borc' ? 'Açıklama' : 'Banka havalesi / Nakit (boş bırakılabilir)'} />
          )}
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" min="0" step="0.01" aria-label={tur === 'borc' ? 'Gümrük (€)' : 'Tutar (€)'} placeholder={tur === 'borc' ? 'Gümrük €' : 'Tutar €'} value={g} onChange={(e) => setG(e.target.value)} />
            <Input type="number" min="0" step="0.01" aria-label={tur === 'borc' ? 'TSE (₺)' : 'Tutar (₺)'} placeholder={tur === 'borc' ? 'TSE ₺' : 'Tutar ₺'} value={t} onChange={(e) => setT(e.target.value)} />
          </div>
          <Button type="submit" size="sm" variant="outline">Devam</Button>
          <p className="text-xs text-muted-foreground">Ödeme kapatma, mahsup ve düzenleme portalda yapılır. Portalda açık bir Cari sekmesi varsa önce yenileyin.</p>
        </form>
      )}
      {mesaj && <p role="status" className={mesaj.hata ? 'mt-2 text-sm text-red-700 dark:text-red-300' : 'mt-2 text-sm'}>{mesaj.metin}</p>}
    </div>
  )
}

/** Geri al düğmesi: yalnızca v2'nin eklediği ve günlüğü duran satırlarda. */
export function GunlukGeriAl({ id, duzenle }: { id: string; duzenle: Duzenle }) {
  const [onay, setOnay] = useState(false)
  const [mesgul, setMesgul] = useState(false)
  const [hata, setHata] = useState('')
  const uygula = async () => {
    setMesgul(true)
    setHata('')
    try {
      await duzenle((depo, kim) => hareketGeriAl(depo, id, kim))
    } catch (e) {
      setHata(hataMetni(e))
    }
    setOnay(false)
    setMesgul(false)
  }
  return (
    <div className="mt-1">
      {onay ? (
        <span className="inline-flex gap-1">
          <Button type="button" size="sm" onClick={() => void uygula()} disabled={mesgul}>Geri almayı onayla</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOnay(false)} disabled={mesgul}>Vazgeç</Button>
        </span>
      ) : <Button type="button" size="sm" variant="ghost" onClick={() => setOnay(true)}>Geri al</Button>}
      {hata && <p role="status" className="max-w-60 text-xs text-red-700 dark:text-red-300">{hata}</p>}
    </div>
  )
}

export function CariGeriAl({ h, duzenle, gunluk }: { h: CariHareket; duzenle: Duzenle; gunluk: Record<string, CariKaydi> | null }) {
  const v2Id = (h as { v2Id?: string }).v2Id
  if (!v2Id) return null
  const durumlar = gunlukDurumlari(gunluk ?? {})
  const kayit = Object.entries(gunluk ?? {}).find(([id, k]) => k.v2Id === v2Id && geriAlinabilir(k, durumlar[id]))
  return kayit ? <GunlukGeriAl id={kayit[0]} duzenle={duzenle} /> : null
}

/** v2'de eklenip artık kartta olmayan hareketler: portalda silinmiş, düzenlenmiş ya da ezilmiş olabilir. */
export function KayipHareketler({ firma, liste, gunluk }: { firma: string; liste: CariHareket[]; gunluk: Record<string, CariKaydi> | null }) {
  const durumlar = gunlukDurumlari(gunluk ?? {})
  const kartta = new Set(liste.map((h) => (h as { v2Id?: string } | null)?.v2Id))
  const kayip = Object.entries(gunluk ?? {}).filter(([id, k]) => k.firma === firma && durumlar[id] === 'gecerli' && !kartta.has(k.v2Id))
  if (!kayip.length) return null
  return (
    <Bolum baslik="v2'de eklenip kartta bulunamayan">
      <ul className="grid gap-1 text-sm text-amber-800 dark:text-amber-200">
        {kayip.map(([id, k]) => <li key={id}>{k.satir.tarih} · {k.satir.aciklama} · {ikili(bedeller(k.satir))}</li>)}
      </ul>
      <p className="mt-1 text-xs text-muted-foreground">Portalda silinmiş, düzenlenmiş ya da eski bir sekme üzerine yazmış olabilir.</p>
    </Bolum>
  )
}
