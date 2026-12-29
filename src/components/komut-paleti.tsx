import { useMemo, useState } from 'react'
import { Building2, Car, FilePlus2, ListFilter, SunMoon } from 'lucide-react'
import {
  Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut,
} from '@/components/ui/command'
import { FILTRELER, type AracSatiri, type Filtre } from '@/lib/arac'
import { eslesir } from '@/lib/bicim'
import { sayfaAdresi, type Sayfa } from '@/lib/menu'
import { aracAramaMetni, PORTAL_URL } from '@/lib/sabitler'

interface Props {
  acik: boolean
  onAcik: (a: boolean) => void
  satirlar: AracSatiri[]
  firmalar: string[]
  sayfalar: Sayfa[]
  onArac: (s: AracSatiri) => void
  onFirma: (f: string) => void
  onFiltre: (f: Filtre) => void
  onTema: () => void
}

export function KomutPaleti({ acik, onAcik, satirlar, firmalar, sayfalar, onArac, onFirma, onFiltre, onTema }: Props) {
  const [sorgu, setSorgu] = useState('')

  const kapat = () => {
    onAcik(false)
    setSorgu('')
  }
  const calistir = (is: () => void) => () => {
    kapat()
    is()
  }

  // cmdk'nin kendi eşleştirmesi Türkçe harfleri tanımadığı için süzme burada yapılır.
  const { araclar, firmaSonuc, islemler } = useMemo(() => {
    const uyar = (m: string) => eslesir(m, sorgu)
    return {
      araclar: sorgu.trim() ? satirlar.filter((s) => uyar(aracAramaMetni(s))).slice(0, 8) : [],
      firmaSonuc: firmalar.filter(uyar).slice(0, 5),
      islemler: [
        ...sayfalar.map((s) => ({
          id: `sayfa-${s.id}`, ad: `Git: ${s.ad}`, ipucu: '', ikon: s.ikon,
          is: () => { window.location.hash = sayfaAdresi(s.id) },
        })),
        // Dilekçe yalnız yöneticide; yönetici sayfaları görünmüyorsa izleyicidir.
        ...(sayfalar.some((s) => s.id === 'gunluk') ? [{ id: 'dilekce', ad: 'Yeni Dilekçe', ipucu: 'Mevcut portalda açılır', ikon: FilePlus2,
          is: () => { window.open(PORTAL_URL, '_blank', 'noopener') } }] : []),
        { id: 'tema', ad: 'Temayı değiştir', ipucu: '', ikon: SunMoon, is: onTema },
        ...FILTRELER.map((f) => ({
          id: `filtre-${f.deger}`, ad: `Göster: ${f.etiket}`, ipucu: '', ikon: ListFilter, is: () => onFiltre(f.deger),
        })),
      ].filter((i) => uyar(i.ad)),
    }
  }, [sorgu, satirlar, firmalar, sayfalar, onFiltre, onTema])

  return (
    <CommandDialog
      open={acik}
      onOpenChange={(a) => (a ? onAcik(true) : kapat())}
      title="Komut paleti"
      description="Şasi, firma veya işlem arayın"
      className="top-[15%] sm:max-w-xl"
    >
      <Command shouldFilter={false} loop>
        <CommandInput value={sorgu} onValueChange={setSorgu} placeholder="Şasi no, firma veya işlem ara…" />
        <CommandList className="max-h-96">
          <CommandEmpty>Sonuç bulunamadı.</CommandEmpty>
          {araclar.length > 0 && (
            <CommandGroup heading="Araçlar">
              {araclar.map((s) => (
                <CommandItem key={s.id} value={s.id} onSelect={calistir(() => onArac(s))}>
                  <Car />
                  <span className="truncate">{[s.arac.marka, s.arac.model].filter(Boolean).join(' ')}</span>
                  <span className="hidden truncate text-xs text-muted-foreground sm:inline">{s.arac.firma}</span>
                  <CommandShortcut className="font-mono tracking-normal">{s.arac.sasi}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {firmaSonuc.length > 0 && (
            <CommandGroup heading="Firmalar">
              {firmaSonuc.map((f) => (
                <CommandItem key={f} value={`firma-${f}`} onSelect={calistir(() => onFirma(f))}>
                  <Building2 /> {f}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {islemler.length > 0 && (
            <CommandGroup heading="İşlemler">
              {islemler.map(({ id, ad, ipucu, ikon: Ikon, is }) => (
                <CommandItem key={id} value={id} onSelect={calistir(is)}>
                  <Ikon /> {ad}
                  {ipucu && <CommandShortcut className="tracking-normal">{ipucu}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
