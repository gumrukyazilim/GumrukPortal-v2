import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Rozet } from '@/components/rozet'
import { Button } from '@/components/ui/button'
import { sayfaAdresi, type Sayfa } from '@/lib/menu'
import { PORTAL_URL } from '@/lib/sabitler'

/** Henüz v2'ye taşınmamış ekranların yer tutucusu. */
export function Yakinda({ sayfa }: { sayfa: Sayfa }) {
  const Ikon = sayfa.ikon
  return (
    <section className="mx-auto mt-10 grid max-w-md justify-items-center gap-4 rounded-xl border bg-card px-6 py-10 text-center sm:mt-20">
      <span className="grid size-12 place-items-center rounded-xl border bg-muted text-muted-foreground">
        <Ikon className="size-6" aria-hidden />
      </span>
      <Rozet ton="mavi">Yakında (Faz {sayfa.yakinda?.faz})</Rozet>
      <div className="grid gap-1.5">
        <h1 className="text-xl font-semibold tracking-tight">{sayfa.ad}</h1>
        <p className="text-sm text-balance text-muted-foreground">{sayfa.yakinda?.aciklama}</p>
        <p className="text-sm text-balance text-muted-foreground">
          {sayfa.yakinda?.portalNotu ?? 'O zamana kadar mevcut portaldan devam edebilirsiniz.'}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button asChild size="sm">
          <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer">Mevcut portalı aç <ExternalLink /></a>
        </Button>
        <Button asChild size="sm" variant="ghost">
          <a href={sayfaAdresi('gelen')}><ArrowLeft /> Gelen Araçlar</a>
        </Button>
      </div>
    </section>
  )
}
