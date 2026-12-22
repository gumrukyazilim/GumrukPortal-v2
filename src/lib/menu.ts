import { useEffect, useSyncExternalStore } from 'react'
import {
  Building2, Calculator, Car, ChartColumn, FileSearch, FileText, Layers, PackageCheck, Ship, Wallet, type LucideIcon,
} from 'lucide-react'

export type SayfaId = 'gelen' | 'kiymet' | 'gelecek' | 'ozet-beyan' | 'cari' | 'firma' | 'analiz'

interface Ortak {
  ad: string
  ikon: LucideIcon
  /** Yalnızca yönetici hesabında görünür. */
  yonetici?: boolean
}
export interface Sayfa extends Ortak {
  id: SayfaId
  /** Henüz taşınmayan ekranlar için: hangi fazda geleceği ve ne işe yarayacağı. */
  yakinda?: { faz: string; aciklama: string; portalNotu?: string }
}
/** Mevcut portala giden kısayol. */
export interface Kisayol extends Ortak {
  id: string
  dis: true
}
export type MenuOgesi = Sayfa | Kisayol

export const MENU: { baslik: string; ogeler: MenuOgesi[] }[] = [
  {
    baslik: 'Operasyon',
    ogeler: [
      { id: 'gelen', ad: 'Gelen Araçlar', ikon: Car },
      {
        id: 'kiymet', ad: 'Kıymet Listesi', ikon: FileSearch,
        yakinda: { faz: '1C', aciklama: 'Kıymet araştırmasındaki araçlar, yazı numaraları ve tekit tarihleri burada listelenecek.' },
      },
      {
        id: 'gelecek', ad: 'Gelecek Araçlar', ikon: Ship, yonetici: true,
        yakinda: { faz: '1C', aciklama: 'Henüz gelmemiş araçlar ve hazırlık durumları burada izlenecek.' },
      },
      {
        id: 'ozet-beyan', ad: 'Özet Beyan Gruplama', ikon: Layers,
        yakinda: {
          faz: '1D', aciklama: 'Aynı özet beyanla gelen araçlar burada tek grup altında görünecek.',
          portalNotu: 'Bu yeni bir ekran; şimdilik özet beyan numarasına mevcut portaldaki araç kaydından bakabilirsiniz.',
        },
      },
    ],
  },
  {
    baslik: 'Finans & Kurumsal',
    ogeler: [
      {
        id: 'cari', ad: 'Cari Kartlar', ikon: Wallet, yonetici: true,
        yakinda: { faz: '1D', aciklama: 'Firmaların cari hareketleri ve bakiyeleri burada görünecek.' },
      },
      {
        id: 'firma', ad: 'Firma Arşivi', ikon: Building2, yonetici: true,
        yakinda: { faz: '1D', aciklama: 'Firma bilgileri ve firmaların geçmiş araçları burada görünecek.' },
      },
      {
        id: 'analiz', ad: 'Analiz', ikon: ChartColumn,
        yakinda: { faz: '1D', aciklama: 'Dönemlere göre araç, ardiye ve vergi grafikleri burada görünecek.' },
      },
    ],
  },
  {
    baslik: 'Eski Portal Kısayolları',
    ogeler: [
      { id: 'dilekce', ad: 'Dilekçeler', ikon: FileText, dis: true },
      { id: 'tse', ad: "TSE / 4'lü Paket", ikon: PackageCheck, dis: true },
      { id: 'vergi', ad: 'Vergi Hesaplama', ikon: Calculator, dis: true },
    ],
  },
]

const SAYFALAR = MENU.flatMap((g) => g.ogeler).filter((o): o is Sayfa => !('dis' in o))
const ANA_SAYFA = SAYFALAR[0]

export const sayfaAdresi = (id: SayfaId) => `#/${id}`

export const gorunenMenu = (yonetici: boolean) =>
  MENU.map((g) => ({ ...g, ogeler: g.ogeler.filter((o) => yonetici || !o.yonetici) })).filter((g) => g.ogeler.length > 0)

export const gorunenSayfalar = (yonetici: boolean) => SAYFALAR.filter((s) => yonetici || !s.yonetici)

const hashDinle = (bildir: () => void) => {
  window.addEventListener('hashchange', bildir)
  return () => window.removeEventListener('hashchange', bildir)
}

/** Açık ekran adresten okunur; geri tuşu ve sayfa yenileme çalışır. Yetkisiz veya bilinmeyen adres ana ekrana düşer. */
export function useSayfa(yonetici: boolean): Sayfa {
  const hash = useSyncExternalStore(hashDinle, () => window.location.hash)
  const sayfa = gorunenSayfalar(yonetici).find((s) => sayfaAdresi(s.id) === hash) ?? ANA_SAYFA
  useEffect(() => {
    // Süslü parantez şart: yeni Chrome'da scrollTo bir Promise döndürür, React onu temizlik işlevi sanıp çöker.
    window.scrollTo(0, 0)
  }, [sayfa.id])
  return sayfa
}
