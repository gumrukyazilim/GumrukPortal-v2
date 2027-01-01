import { useCallback, useEffect, useState } from 'react'
import { YEDEK_TARIFE, type Tarifeler } from '@/lib/ardiye'
import type { Depo } from '@/lib/duzenle'
import type { TarifeSatiri } from '@/lib/gtip-oneri'
import type { OkumaDurumu } from './firebase-oku'
import { ornekDepo } from './ornek-depo'
import { ornekAraclar, ornekCari, ornekFirmalar, ornekGelecek, ornekKiymet, ORNEK_GTIP_TARIFESI } from './ornek'

/**
 * Canlı adreste gerçek veri, diğer her yerde örnek veri açılır.
 *
 * Yerelde gerçek kayıtları (salt okunur) görmek için v2/.env.local içine VITE_CANLI_OKU=1 yazılır.
 * Ayar yalnızca `npm run dev` altında ve localhost'ta geçerlidir; derlenen pakete girmez.
 * Bağlantı portal girişi ister; yazma yalnızca yöneticiye ve kayıt bazındadır (firebase-yaz.ts).
 *   ?kaynak=ornek    → örnek veri (yayında da)
 *   ?kaynak=ornek&rol=izleyici → örnek veride izleyici menüsü; gerçek hesabın yetkisini etkilemez
 *   ?kaynak=firebase → test kökü (portal_data_dev), yalnızca yerelde
 */
const YAYIN = window.location.hostname === 'gumrukyazilim.github.io'
const YEREL = ['localhost', '127.0.0.1'].includes(window.location.hostname)
const sorgu = new URLSearchParams(window.location.search)
const istek = sorgu.get('kaynak')
const YEREL_CANLI = import.meta.env.DEV && YEREL && import.meta.env.VITE_CANLI_OKU === '1' && !istek

const CANLI = (YAYIN && istek !== 'ornek') || YEREL_CANLI
const FIREBASE = CANLI || (!YAYIN && istek === 'firebase')
const KOK = CANLI ? 'portal_data_test' : 'portal_data_dev'

export const KAYNAK_ETIKET = CANLI ? 'Canlı veri' : FIREBASE ? 'Test verisi' : 'Örnek veri'

const TARIFE_URL =
  'https://script.google.com/macros/s/AKfycbx8h2iVWt7A2bY80edWL5qvrRVPfuQIdtl5hCMM3bvWwkWcJuhB5Gbtm3I-CYIdQzTjkg/exec?action=tarifeGetir'

let gtipTarifesi: Promise<TarifeSatiri[]> | null = null
/** İlk isteyen okur, sonuç oturum boyunca saklanır; başarısız deneme saklanmaz. */
export function gtipTarifesiOku(): Promise<TarifeSatiri[]> {
  gtipTarifesi ??= (FIREBASE ? import('./firebase-oku').then((m) => m.gtipTarifesiOku()) : Promise.resolve(ORNEK_GTIP_TARIFESI))
    .catch((hata: unknown) => {
      gtipTarifesi = null
      throw hata
    })
  return gtipTarifesi
}

export type VeriDurumu = OkumaDurumu | { tur: 'yukleniyor' }

export interface Kim { kim: string; simdi: number; kayitNo: string }
/** Bir düzenleme işlemini yazılabilir depoyla çalıştırır. */
export type Duzenle = (is: (depo: Depo, kim: Kim) => Promise<void>) => Promise<void>

const kayitKimligi = (kim: string): Kim => {
  const simdi = Date.now()
  return { kim, simdi, kayitNo: `${simdi}-${Math.random().toString(36).slice(2, 7)}` }
}

export function useAraclar(bugun: Date): { veri: VeriDurumu; duzenle: Duzenle | null } {
  const [ornek, setOrnek] = useState<Extract<VeriDurumu, { tur: 'hazir' }>>(() => {
    const araclar = FIREBASE ? [] : ornekAraclar(bugun)
    const yonetici = sorgu.get('rol') !== 'izleyici'
    return {
      tur: 'hazir', araclar, yonetici, kiymet: ornekKiymet(araclar),
      gelecek: yonetici ? ornekGelecek(bugun, araclar) : null, gelecekSilinen: yonetici ? {} : null,
      cari: yonetici ? ornekCari(bugun, araclar) : null, ...ornekFirmalar(yonetici),
      ekGonderici: yonetici ? [{ id: '99DE000000001', ad: 'ÖRNEK EK GÖNDERİCİ GMBH' }] : null,
      etiketler: {}, gunluk: yonetici ? {} : null, cariGunluk: yonetici ? {} : null,
      hazirliklar: yonetici ? {} : null,
    }
  })
  const [durum, setDurum] = useState<VeriDurumu>({ tur: 'yukleniyor' })

  useEffect(() => {
    if (!FIREBASE) return
    let birak: (() => void) | undefined
    let iptal = false
    import('./firebase-oku')
      .then((m) => {
        if (!iptal) birak = m.araclariDinle(KOK, setDurum)
      })
      .catch(() => setDurum({ tur: 'hata', mesaj: 'Veri modülü yüklenemedi. Sayfayı yenileyin.' }))
    return () => {
      iptal = true
      birak?.()
    }
  }, [])

  const [depoVerisi] = useState(() => ({
    decl: structuredClone(ornek.araclar), gelecekData: structuredClone(ornek.gelecek ?? []),
    firm: Object.fromEntries((ornek.firmaAdlari ?? []).map((f) => [f, [{ sasi: 'WBATEST1999999002', marka: 'BMW', model: '320I', evrak: 'Açık' }]])), kiymet: structuredClone(ornek.kiymet), v2Etiket: {}, v2Kayit: {},
    cariData: structuredClone(ornek.cari ?? {}), gelecekSilinen: {}, ekGonderici: structuredClone(ornek.ekGonderici ?? []), firmNames: [...(ornek.firmaAdlari ?? [])], v2CariKayit: {}, v2TseHazirlik: {},
  }))
  const yonetici = FIREBASE ? durum.tur === 'hazir' && durum.yonetici : ornek.yonetici
  const duzenle = useCallback<Duzenle>(async (is) => {
    if (FIREBASE) {
      const { depo, kim } = await (await import('./firebase-yaz')).yaziciAc(KOK)
      return is(depo, kayitKimligi(kim))
    }
    const depo = ornekDepo(depoVerisi, () => {
      const v = structuredClone(depoVerisi)
      setOrnek((o) => ({
        ...o, araclar: v.decl, kiymet: v.kiymet, etiketler: v.v2Etiket, gunluk: v.v2Kayit,
        gelecek: o.gelecek && (v.gelecekData ?? []), gelecekSilinen: o.gelecekSilinen && v.gelecekSilinen, firmaAdlari: o.firmaAdlari && v.firmNames, ekGonderici: o.ekGonderici && (v.ekGonderici ?? []), cari: o.cari && v.cariData, cariGunluk: v.v2CariKayit, hazirliklar: v.v2TseHazirlik,
      }))
    })
    return is(depo, kayitKimligi('örnek'))
  }, [depoVerisi])

  // Yerelde canlı veriye bağlanıldığında yazma kapalıdır; düzenleme yalnızca yayındaki adreste.
  return { veri: FIREBASE ? durum : ornek, duzenle: yonetici && !YEREL_CANLI ? duzenle : null }
}

export function useTarife(): { tarifeler: Tarifeler; yedek: boolean } {
  const [tarifeler, setTarifeler] = useState<Tarifeler | null>(null)
  useEffect(() => {
    if (!FIREBASE) return
    const iptal = new AbortController()
    fetch(TARIFE_URL, { signal: iptal.signal })
      .then((r) => r.json())
      .then((r: { ok?: boolean; tarifeler?: Tarifeler }) => {
        if (r.ok && r.tarifeler) setTarifeler(r.tarifeler)
      })
      .catch(() => {
        // Tarife alınamazsa yedekle hesaplanır; çekmece bunu ekranda belirtir.
      })
    return () => iptal.abort()
  }, [])
  return { tarifeler: tarifeler ?? YEDEK_TARIFE, yedek: tarifeler === null }
}

function gunBasi(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/** Bugünün tarihi; gece yarısı geçince gün sayıları yenilensin diye izlenir. */
export function useBugun(): Date {
  const [bugun, setBugun] = useState(gunBasi)
  useEffect(() => {
    const t = setInterval(() => {
      setBugun((eski) => (gunBasi().getTime() === eski.getTime() ? eski : gunBasi()))
    }, 60_000)
    return () => clearInterval(t)
  }, [])
  return bugun
}
