import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, FilePlus2, Plus, Menu, Moon, Search, Sun } from 'lucide-react'
import { Analiz } from '@/components/analiz'
import { AracCekmecesi } from '@/components/arac-cekmecesi'
import { AracTablosu } from '@/components/arac-tablosu'
import { Dilekceler } from '@/components/dilekceler'
import { CariKartlar } from '@/components/cari-kartlar'
import { FirmaArsivi } from '@/components/firma-arsivi'
import { FirmaSecimi } from '@/components/firma-secimi'
import { GelenFormu } from '@/components/gelen-ekle'
import { GelecekAraclar } from '@/components/gelecek-araclar'
import { Giris } from '@/components/giris'
import { KiymetListesi } from '@/components/kiymet-listesi'
import { KiymetTemizligi } from '@/components/kiymet-temizligi'
import { Gunluk } from '@/components/gunluk'
import { KomutPaleti } from '@/components/komut-paleti'
import { KpiKartlari } from '@/components/kpi-kartlari'
import { OzetBeyan } from '@/components/ozet-beyan'
import { Rozet } from '@/components/rozet'
import { SayfaBasligi } from '@/components/sayfa-basligi'
import { TsePaket } from '@/components/tse-paket'
import { Button } from '@/components/ui/button'
import { YanMenu, MobilMenu, useMenuDar } from '@/components/yan-menu'
import { csvUret } from '@/lib/csv'
import { hazirlikTablosu } from '@/lib/tse-hazirlik'
import { KAYNAK_ETIKET, useAraclar, useBugun, useTarife } from '@/data/kaynak'
import { alanAdi, sasiAnahtari, sonradanDegisen } from '@/lib/duzenle'
import { secimAnahtarlari, seciliAraclar } from '@/lib/toplu-ardiye'
import { TopluArdiye } from '@/components/toplu-ardiye'
import { filtreKosulu, satirYap, VARSAYILAN_FILTRE, type AracSatiri, type Filtre } from '@/lib/arac'
import { eslesir, tarihYaz } from '@/lib/bicim'
import type { CariFiltre } from '@/lib/cari'
import type { FirmaFiltre } from '@/lib/firma'
import type { GelecekFiltre } from '@/lib/gelecek'
import type { KiymetFiltre } from '@/lib/kiymet'
import type { OzetFiltre } from '@/lib/ozet-beyan'
import { gorunenSayfalar, sayfaAdresi, useSayfa } from '@/lib/menu'
import { aracAramaMetni, BOS_SECIM, firmaListesi, PORTAL_URL, TUM_FIRMALAR, type ListeSecimi } from '@/lib/sabitler'
import { cn } from '@/lib/utils'

const AylikGrafik = lazy(() => import('@/components/aylik-grafik'))

const TEMA_ANAHTARI = 'gpv2_tema'
const MAC = /Mac|iPhone|iPad/.test(navigator.userAgent)

function useTema() {
  const [koyu, setKoyu] = useState(() => document.documentElement.classList.contains('dark'))
  const degistir = useCallback(() => {
    setKoyu((eski) => {
      const yeni = !eski
      document.documentElement.classList.toggle('dark', yeni)
      try {
        localStorage.setItem(TEMA_ANAHTARI, yeni ? 'koyu' : 'acik')
      } catch {
        // Depolama kapalıysa tema yalnızca bu oturumda geçerli olur.
      }
      return yeni
    })
  }, [])
  return { koyu, degistir }
}

const Yukleniyor = ({ ne }: { ne: string }) => (
  <p role="status" className="py-24 text-center text-muted-foreground">{ne} yükleniyor…</p>
)

const BOS_GONDERICI: never[] = []
export default function App() {
  const { koyu, degistir: temaDegistir } = useTema()
  const bugun = useBugun()
  const { veri, duzenle } = useAraclar(bugun)
  const { tarifeler, yedek } = useTarife()

  const yonetici = veri.tur === 'hazir' ? veri.yonetici : null
  const menuVar = veri.tur === 'hazir' || veri.tur === 'yukleniyor'
  const sayfa = useSayfa(yonetici === true)
  const sayfalar = useMemo(() => (yonetici === null ? [] : gorunenSayfalar(yonetici)), [yonetici])
  const [menuDar, menuDaralt] = useMenuDar()
  const [mobilMenu, setMobilMenu] = useState(false)

  const [firma, setFirma] = useState(TUM_FIRMALAR)
  const [filtre, setFiltreHam] = useState<Filtre>(VARSAYILAN_FILTRE)
  const [yalnizEksik, setYalnizEksik] = useState(false)
  // Tamamlanan araçta eksik evrak takibi olmadığından iki filtre birlikte boş sonuç verirdi.
  const setFiltre = useCallback((f: Filtre) => {
    setFiltreHam(f)
    if (f === 'kapali') setYalnizEksik(false)
  }, [])
  const [arama, setArama] = useState('')
  const [kiymetSecim, setKiymetSecim] = useState<ListeSecimi<KiymetFiltre>>(BOS_SECIM)
  const [gelecekSecim, setGelecekSecim] = useState<ListeSecimi<GelecekFiltre>>(BOS_SECIM)
  const [ozetSecim, setOzetSecim] = useState<ListeSecimi<OzetFiltre>>(BOS_SECIM)
  const [cariSecim, setCariSecim] = useState<ListeSecimi<CariFiltre>>(BOS_SECIM)
  const [firmaSecim, setFirmaSecim] = useState<ListeSecimi<FirmaFiltre>>(BOS_SECIM)
  const [paletAcik, setPaletAcik] = useState(false)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [cekmeceAcik, setCekmeceAcik] = useState(false)
  // Seçili kart sekmesi araçlar arasında gezerken korunur.
  const [sekme, setSekme] = useState('genel')

  const araclar = veri.tur === 'hazir' ? veri.araclar : null
  const etiketler = veri.tur === 'hazir' ? veri.etiketler : null
  const satirlar = useMemo(
    () => (araclar ?? []).map((d, i) => ({
      ...satirYap(d, i, tarifeler, bugun),
      ihtilafli: etiketler?.[sasiAnahtari(d.sasi)]?.ihtilafli === true,
    })),
    [araclar, etiketler, tarifeler, bugun],
  )
  // v2'de yapılıp eski bir portal sekmesince geri yazılmış görünen değişiklikler (günlük yalnız yöneticide).
  const gunluk = veri.tur === 'hazir' ? veri.gunluk : null
  const ezilenler = useMemo(() => {
    const kayitlar = Object.values(gunluk ?? {})
    if (!kayitlar.length) return []
    return satirlar.flatMap((s) => {
      const anahtar = sasiAnahtari(s.arac.sasi)
      const alanlar = sonradanDegisen(s.arac, kayitlar.filter((k) => k.sasi === anahtar))
      return alanlar.length ? [{ s, alanlar }] : []
    })
  }, [satirlar, gunluk])
  const secili = satirlar.find((s) => s.id === seciliId) ?? null
  const [yeniKayit, setYeniKayit] = useState(false)
  const [kayitBildirimi, setKayitBildirimi] = useState('')
  const [ardiyeSecimi, setArdiyeSecimi] = useState<ReadonlySet<string>>(() => new Set())
  const anahtarlar = useMemo(() => secimAnahtarlari(satirlar), [satirlar])
  const ardiyeAraclari = useMemo(() => seciliAraclar(satirlar, ardiyeSecimi), [satirlar, ardiyeSecimi])
  const ardiyeFirmasi = veri.tur === 'hazir' ? veri.firmaMeta?.[ardiyeAraclari[0]?.arac.firma ?? ''] : undefined
  const hazirliklar = (veri.tur === 'hazir' ? veri.hazirliklar : null) ?? {}
  const firmaKaydi = veri.tur === 'hazir' && secili ? veri.firmaMeta?.[secili.arac.firma ?? ''] : undefined
  const firmalar = useMemo(() => firmaListesi(satirlar.map((s) => s.arac.firma)), [satirlar])
  const firmaSatirlari = useMemo(
    () => (firma === TUM_FIRMALAR ? satirlar : satirlar.filter((s) => s.arac.firma === firma)),
    [satirlar, firma],
  )
  const suzulen = useMemo(
    () => firmaSatirlari.filter(filtreKosulu(filtre)).filter((s) => !arama || eslesir(aracAramaMetni(s), arama)),
    [firmaSatirlari, filtre, arama],
  )
  const eksikliler = useMemo(() => suzulen.filter((s) => s.eksikler.length > 0), [suzulen])

  useEffect(() => {
    const dinle = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletAcik((a) => !a)
      }
    }
    window.addEventListener('keydown', dinle)
    return () => window.removeEventListener('keydown', dinle)
  }, [])

  const aracAc = useCallback((s: AracSatiri) => {
    setSeciliId(s.id)
    setCekmeceAcik(true)
  }, [])

  const tseAc = useCallback((s: AracSatiri) => {
    setSekme('evrak')
    aracAc(s)
  }, [aracAc])

  // Paletten seçilen firma ve filtre araç tablosunu süzer; başka ekrandaysa önce oraya dönülür.
  const paletFirma = useCallback((f: string) => {
    window.location.hash = sayfaAdresi('gelen')
    setFirma(f)
  }, [])
  const paletFiltre = useCallback((f: Filtre) => {
    window.location.hash = sayfaAdresi('gelen')
    setFiltre(f)
  }, [setFiltre])

  return (
    <div className="flex min-h-svh">
      {menuVar && <YanMenu sayfa={sayfa.id} yonetici={yonetici} dar={menuDar} onDar={menuDaralt} />}
      {menuVar && <MobilMenu sayfa={sayfa.id} yonetici={yonetici} acik={mobilMenu} onAcik={setMobilMenu} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-screen-2xl items-center gap-2 px-4 sm:px-6">
            {menuVar && (
              <Button variant="ghost" size="icon" onClick={() => setMobilMenu(true)} aria-label="Menüyü aç" className="-ml-2 lg:hidden">
                <Menu />
              </Button>
            )}
            <span className={cn('font-semibold tracking-tight', menuVar && 'lg:hidden')}>GümrükPortal</span>
            <Rozet ton={KAYNAK_ETIKET === 'Canlı veri' ? 'yesil' : 'sari'} className="hidden sm:inline-flex">
              {KAYNAK_ETIKET}
            </Rozet>
            <Button
              variant="outline"
              onClick={() => setPaletAcik(true)}
              aria-label="Komut paletini aç"
              className="ml-auto justify-start gap-2 font-normal text-muted-foreground md:w-72"
            >
              <Search />
              <span className="hidden md:inline">Şasi, firma veya işlem ara</span>
              <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-sans text-xs md:inline">
                {MAC ? '⌘K' : 'Ctrl K'}
              </kbd>
            </Button>
            <Button variant="ghost" size="icon" onClick={temaDegistir} aria-label={koyu ? 'Aydınlık temaya geç' : 'Koyu temaya geç'}>
              {koyu ? <Sun /> : <Moon />}
            </Button>
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
              <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" title="Mevcut portalı yeni sekmede açar">
                <span className="sr-only sm:not-sr-only">Eski Sürüm</span> <ExternalLink />
              </a>
            </Button>
            {yonetici === true && (
              <Button asChild>
                <a href={sayfaAdresi('dilekce')}>
                  <FilePlus2 /> <span className="hidden sm:inline">Yeni Dilekçe</span>
                  <span className="sr-only sm:hidden">Yeni Dilekçe</span>
                </a>
              </Button>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6">
          {veri.tur === 'giris' && <Giris />}
          {veri.tur === 'yukleniyor' && <Yukleniyor ne="Araçlar" />}
          {(veri.tur === 'yetkisiz' || veri.tur === 'hata') && (
            <div role="alert" className="mx-auto mt-24 max-w-md rounded-xl border bg-card p-6 text-center">
              <h1 className="font-semibold">{veri.tur === 'hata' ? 'Veriler okunamadı' : 'Bu ekrana erişiminiz yok'}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{veri.mesaj}</p>
              <Button asChild variant="outline" className="mt-4"><a href={PORTAL_URL}>Mevcut portala dön</a></Button>
            </div>
          )}
          {veri.tur === 'hazir' && sayfa.id === 'kiymet' && veri.yonetici && duzenle && veri.kiymet && (
            <KiymetTemizligi kayitlar={veri.kiymet} duzenle={duzenle} />
          )}
          {veri.tur === 'hazir' && sayfa.id === 'kiymet' && (veri.kiymet ? (
            <KiymetListesi
              kayitlar={veri.kiymet} araclar={satirlar} bugun={bugun}
              secim={kiymetSecim} onSecim={setKiymetSecim} onArac={aracAc}
            />
          ) : <Yukleniyor ne="Kıymet kayıtları" />)}
          {veri.tur === 'hazir' && sayfa.id === 'gelecek' && (veri.gelecek && veri.gelecekSilinen ? (
            <GelecekAraclar
              kayitlar={veri.gelecek} silinen={veri.gelecekSilinen} araclar={satirlar} bugun={bugun}
              secim={gelecekSecim} onSecim={setGelecekSecim} duzenle={veri.yonetici ? duzenle : null}
              kayitliFirmalar={(veri.firmaAdlari ?? []).filter((f) => !veri.firmaMeta?.[f]?.isArchived)}
              tumFirmalar={veri.firmaAdlari ?? []}
              ekGonderici={veri.ekGonderici ?? BOS_GONDERICI}
            />
          ) : <Yukleniyor ne="Gelecek araçlar" />)}
          {veri.tur === 'hazir' && sayfa.id === 'ozet-beyan' && (
            <OzetBeyan araclar={satirlar} bugun={bugun} secim={ozetSecim} onSecim={setOzetSecim} onArac={aracAc} />
          )}
          {veri.tur === 'hazir' && sayfa.id === 'dilekce' && veri.yonetici && (
            <Dilekceler araclar={satirlar} firmaMeta={veri.firmaMeta} bugun={bugun} duzenle={duzenle} />
          )}
          {veri.tur === 'hazir' && sayfa.id === 'tse' && veri.yonetici && (
            <TsePaket araclar={satirlar} hazirliklar={hazirliklar} onArac={tseAc} />
          )}
          {veri.tur === 'hazir' && sayfa.id === 'cari' && (veri.cari ? (
            <CariKartlar cari={veri.cari} araclar={satirlar} meta={veri.firmaMeta} bugun={bugun} secim={cariSecim} onSecim={setCariSecim} onArac={aracAc} duzenle={duzenle} gunluk={veri.cariGunluk} />
          ) : <Yukleniyor ne="Cari kartlar" />)}
          {veri.tur === 'hazir' && sayfa.id === 'firma' && (veri.firmaAdlari && veri.firmaMeta && veri.gelecek && veri.gelecekSilinen ? (
            <FirmaArsivi
              adlar={veri.firmaAdlari} meta={veri.firmaMeta} gelecek={veri.gelecek} silinen={veri.gelecekSilinen}
              araclar={satirlar} bugun={bugun} secim={firmaSecim} onSecim={setFirmaSecim} onArac={aracAc}
              duzenle={veri.yonetici ? duzenle : null}
            />
          ) : <Yukleniyor ne="Firmalar" />)}
          {veri.tur === 'hazir' && sayfa.id === 'gunluk' && duzenle && (veri.gunluk && veri.cariGunluk ? (
            <Gunluk gunluk={veri.gunluk} cariGunluk={veri.cariGunluk} duzenle={duzenle} />
          ) : <Yukleniyor ne="Günlük" />)}
          {veri.tur === 'hazir' && sayfa.id === 'analiz' && <Analiz araclar={satirlar} bugun={bugun} tarifeYedek={yedek} />}
          {veri.tur === 'hazir' && sayfa.id === 'gelen' && (
            <div className="grid gap-5">
              <SayfaBasligi baslik="Araç Takip ve Operasyon" alt={`${tarihYaz(bugun)} itibarıyla`}>
                <div className="flex flex-wrap items-center gap-2">
                  <FirmaSecimi firmalar={firmalar} deger={firma} onSec={setFirma} />
                  {veri.yonetici && duzenle && (
                    <Button type="button" onClick={() => { setKayitBildirimi(''); setYeniKayit(true) }}>
                      <Plus /> Yeni Kayıt
                    </Button>
                  )}
                </div>
              </SayfaBasligi>
              {kayitBildirimi && <p role="status" className="rounded-xl border bg-card px-4 py-3 text-sm">{kayitBildirimi}</p>}
              {yeniKayit && veri.yonetici && duzenle && (
                <GelenFormu
                  firmalar={(veri.firmaAdlari ?? []).filter((f) => !veri.firmaMeta?.[f]?.isArchived)}
                  tumFirmalar={veri.firmaAdlari ?? []} arsivli={(f) => !!veri.firmaMeta?.[f]?.isArchived}
                  kayitlar={[...(veri.gelecek ?? []), ...satirlar.map((s) => s.arac)]}
                  ekGonderici={veri.ekGonderici ?? BOS_GONDERICI} bugun={bugun} duzenle={duzenle}
                  onKapat={() => setYeniKayit(false)}
                  onBitti={(m) => { setYeniKayit(false); setKayitBildirimi(m) }}
                />
              )}
              {ezilenler.length > 0 && (
                <div role="alert" className="rounded-xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  <p>v2'de yapılan değişiklik eski değerine dönmüş. Portalda eski bir sekme kaydetmiş olabilir:</p>
                  <ul className="mt-1">
                    {ezilenler.map(({ s, alanlar }) => (
                      <li key={s.id}>
                        <button type="button" className="cursor-pointer text-left underline" onClick={() => aracAc(s)}>
                          {s.arac.marka} {s.arac.model} · {String(s.arac.sasi).slice(-6)}: {alanlar.map(alanAdi).join(', ')}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <KpiKartlari satirlar={firmaSatirlari} secili={filtre} onSec={setFiltre} />
              {yonetici && (
                <TopluArdiye
                  secili={ardiyeAraclari} onTemizle={() => setArdiyeSecimi(new Set())}
                  tarifeler={tarifeler} tarifeYedek={yedek} bugun={bugun}
                  vergiNo={String(ardiyeFirmasi?.vergiNo || ardiyeFirmasi?.tcNo || '')}
                />
              )}
              <AracTablosu
                secim={yonetici ? {
                  secili: (s) => ardiyeSecimi.has(anahtarlar.get(s.id)!),
                  degistir: (s) => setArdiyeSecimi((eski) => {
                    const yeni = new Set(eski)
                    const k = anahtarlar.get(s.id)!
                    if (!yeni.delete(k)) yeni.add(k)
                    return yeni
                  }),
                } : undefined}
                satirlar={yalnizEksik ? eksikliler : suzulen}
                arama={arama}
                onArama={setArama}
                filtre={filtre}
                onFiltre={setFiltre}
                yalnizEksik={yalnizEksik}
                onYalnizEksik={setYalnizEksik}
                eksikSayisi={eksikliler.length}
                onSec={aracAc}
                csv={duzenle ? (liste) => {
                  const t = hazirlikTablosu(liste, satirlar, hazirliklar)
                  return csvUret(t.basliklar, t.satirlar)
                } : undefined}
              />
              <section className="rounded-xl border bg-card p-4">
                <h2 className="text-sm font-medium">Aylık gelen araç</h2>
                <p className="mb-3 text-xs text-muted-foreground">
                  Son 12 ay · {firma === TUM_FIRMALAR ? 'tüm firmalar' : firma}
                </p>
                <Suspense fallback={<div className="h-56" />}>
                  <AylikGrafik satirlar={firmaSatirlari} bugun={bugun} />
                </Suspense>
              </section>
            </div>
          )}
        </main>
      </div>

      <AracCekmecesi
        satir={secili}
        acik={cekmeceAcik}
        sekme={sekme}
        onSekme={setSekme}
        yonetici={yonetici === true}
        duzenle={duzenle}
        gunluk={veri.tur === 'hazir' ? veri.gunluk : null}
        hazirliklar={hazirliklar}
        satirlar={satirlar}
        tarifeler={tarifeler}
        tarifeYedek={yedek}
        bugun={bugun}
        vergiNo={String(firmaKaydi?.vergiNo || firmaKaydi?.tcNo || '')}
        onKapat={() => setCekmeceAcik(false)}
      />
      <KomutPaleti
        acik={paletAcik}
        onAcik={setPaletAcik}
        satirlar={satirlar}
        firmalar={firmalar}
        sayfalar={sayfalar}
        onArac={aracAc}
        onFirma={paletFirma}
        onFiltre={paletFiltre}
        onTema={temaDegistir}
      />
    </div>
  )
}
