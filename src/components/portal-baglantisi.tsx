import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { sasiTemizle } from '@/lib/bicim'
import { PORTAL_URL } from '@/lib/sabitler'

/** v2'de henüz olmayan işler için mevcut portal; portal adresten araç açamadığından şasi panoya alınır. */
export function PortalBaglantisi({ sasi }: { sasi?: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a
        href={PORTAL_URL} target="_blank" rel="noopener noreferrer"
        title={sasi ? 'Mevcut portal açılır, şasi no panoya kopyalanır' : 'Mevcut portalı yeni sekmede açar'}
        onClick={(e) => {
          e.stopPropagation()
          if (sasi) void navigator.clipboard?.writeText(sasiTemizle(sasi)).catch(() => {})
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        Eski portalda aç <ExternalLink />
      </a>
    </Button>
  )
}
