import { Check, Copy, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useKopyala } from '@/lib/kopyala'

const DURUM = { bos: { Ikon: Copy, ad: '' }, tamam: { Ikon: Check, ad: 'Kopyalandı' }, hata: { Ikon: X, ad: 'Kopyalanamadı' } }

export function KopyalaDugmesi({ metin, ad, className }: { metin: string; ad: string; className?: string }) {
  const [sonuc, kopyala] = useKopyala()
  const { Ikon, ad: sonucAdi } = DURUM[sonuc]
  return (
    <Button type="button" variant="outline" size="sm" className={className} onClick={() => kopyala(metin)}>
      <Ikon /> <span role="status">{sonucAdi || ad}</span>
    </Button>
  )
}
