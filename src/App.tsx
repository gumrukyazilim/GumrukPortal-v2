import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, FilePlus2, Menu, Moon, Search, Sun } from 'lucide-react'
import { AracCekmecesi } from '@/components/arac-cekmecesi'
import { AracTablosu } from '@/components/arac-tablosu'
import { Giris } from '@/components/giris'
import { KomutPaleti } from '@/components/komut-paleti'
import { KpiKartlari } from '@/components/kpi-kartlari'
import { Rozet } from '@/components/rozet'
import { Button } from '@/components/ui/button'
import { YanMenu, MobilMenu, useMenuDar } from '@/components/yan-menu'
import { Yakinda } from '@/components/yakinda'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { KAYNAK_ETIKET, useAraclar, useBugun, useTarife } from '@/data/kaynak'
import { filtreKosulu, satirYap, type AracSatiri, type Filtre } from '@/lib/arac'
import { eslesir, tarihYaz } from '@/lib/bicim'
import { gorunenSayfalar, sayfaAdresi, useSayfa } from '@/lib/menu'
import { aracAramaMetni, PORTAL_URL } from '@/lib/sabitler'
import { cn } from '@/lib/utils'

const AylikGrafik = lazy(() => import('@/components/aylik-grafik'))

const TUM_FIRMALAR = '__tumu__'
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

export default function App() {
  const { koyu, degistir: temaDegistir } = useTema()
  const bugun = useBugun()
  const veri = useAraclar(bugun)
  const { tarifeler, yedek } = useTarife()

  const yonetici = veri.tur === 'hazir' ? veri.yonetici : null
  const menuVar = veri.tur === 'hazir' || veri.tur === 'yukleniyor'
  const sayfa = useSayfa(yonetici === true)
  const sayfalar = useMemo(() => (yonetici === null ? [] : gorunenSayfalar(yonetici)), [yonetici])
  const [menuDar, menuDaralt] = useMenuDar()
  const [mobilMenu, setMobilMenu] = useState(false)

  const [firma, setFirma] = useState(TUM_FIRMALAR)
  const [filtre, setFiltreHam] = useState<Filtre>('tumu')
  const [yalnizEksik, setYalnizEksik] = useState(false)
  // Tamamlanan araçta eksik evrak takibi olmadığından iki filtre birlikte boş sonuç verirdi.
  const setFiltre = useCallback((f: Filtre) => {
    setFiltreHam(f)
    if (f === 'kapali') setYalnizEksik(false)
  }, [])
  const [arama, setArama] = useState('')
  const [paletAcik, setPaletAcik] = useState(false)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [cekmeceAcik, setCekmeceAcik] = useState(false)

  const araclar = veri.tur === 'hazir' ? veri.araclar : null
  const satirlar = useMemo(
    () => (araclar ?? []).map((d, i) => satirYap(d, i, tarifeler, bugun)),
    [araclar, tarifeler, bugun],
  )
  const firmalar = useMemo(
    () => [...new Set(satirlar.map((s) => s.arac.firma ?? '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
    [satirlar],
  )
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
            <Button asChild>
              <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" title="Mevcut portalda açılır">
                <FilePlus2 /> <span className="hidden sm:inline">Yeni Dilekçe</span>
                <span className="sr-only sm:hidden">Yeni Dilekçe</span>
              </a>
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-screen-2xl px-4 py-6 sm:px-6">
          {veri.tur === 'giris' && <Giris />}
          {veri.tur === 'yukleniyor' && (
            <p role="status" className="py-24 text-center text-muted-foreground">Araçlar yükleniyor…</p>
          )}
          {(veri.tur === 'yetkisiz' || veri.tur === 'hata') && (
            <div role="alert" className="mx-auto mt-24 max-w-md rounded-xl border bg-card p-6 text-center">
              <h1 className="font-semibold">{veri.tur === 'hata' ? 'Veriler okunamadı' : 'Bu ekrana erişiminiz yok'}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{veri.mesaj}</p>
              <Button asChild variant="outline" className="mt-4"><a href={PORTAL_URL}>Mevcut portala dön</a></Button>
            </div>
          )}
          {veri.tur === 'hazir' && sayfa.yakinda && <Yakinda sayfa={sayfa} />}
          {veri.tur === 'hazir' && !sayfa.yakinda && (
            <div className="grid gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight">Araç Takip ve Operasyon</h1>
                  <p className="text-sm text-muted-foreground">{tarihYaz(bugun)} itibarıyla · salt okunur</p>
                </div>
                <Select value={firma} onValueChange={setFirma}>
                  <SelectTrigger className="w-60" aria-label="Firma filtresi"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TUM_FIRMALAR}>Tüm firmalar</SelectItem>
                    {firmalar.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <KpiKartlari satirlar={firmaSatirlari} secili={filtre} onSec={setFiltre} />
              <AracTablosu
                satirlar={yalnizEksik ? eksikliler : suzulen}
                arama={arama}
                onArama={setArama}
                filtre={filtre}
                onFiltre={setFiltre}
                yalnizEksik={yalnizEksik}
                onYalnizEksik={setYalnizEksik}
                eksikSayisi={eksikliler.length}
                onSec={aracAc}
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
        satir={satirlar.find((s) => s.id === seciliId) ?? null}
        acik={cekmeceAcik}
        tarifeYedek={yedek}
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
