import { useCallback, useState, type ReactNode } from 'react'
import { ExternalLink, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Tooltip } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { gorunenMenu, sayfaAdresi, type MenuOgesi, type SayfaId } from '@/lib/menu'
import { PORTAL_URL } from '@/lib/sabitler'
import { cn } from '@/lib/utils'

const ANAHTAR = 'gpv2_menu'

/** Seçim yapılmadıysa menü yalnız geniş ekranda açık başlar; dar ekranda tabloya yer kalsın. */
export function useMenuDar() {
  const [dar, setDar] = useState(() => {
    try {
      const kayit = localStorage.getItem(ANAHTAR)
      if (kayit) return kayit === 'dar'
    } catch {
      // Depolama kapalıysa ekran genişliğine bakılır.
    }
    return window.innerWidth < 1536
  })
  const degistir = useCallback(() => {
    setDar((eski) => {
      try {
        localStorage.setItem(ANAHTAR, eski ? 'acik' : 'dar')
      } catch {
        // Depolama kapalıysa seçim yalnızca bu oturumda geçerli olur.
      }
      return !eski
    })
  }, [])
  return [dar, degistir] as const
}

function Ipucu({ metin, etkin, children }: { metin: string; etkin: boolean; children: ReactNode }) {
  if (!etkin) return children
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={8}
          className="z-50 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
        >
          {metin}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function Oge({ oge, secili, dar, onGit }: { oge: MenuOgesi; secili: boolean; dar: boolean; onGit?: () => void }) {
  const dis = 'dis' in oge
  const yakinda = !dis && oge.yakinda !== undefined
  const Ikon = oge.ikon
  return (
    <Ipucu etkin={dar} metin={dis ? `${oge.ad} · mevcut portal` : yakinda ? `${oge.ad} · yakında` : oge.ad}>
      <a
        href={dis ? PORTAL_URL : sayfaAdresi(oge.id as SayfaId)}
        {...(dis && { target: '_blank', rel: 'noopener noreferrer' })}
        title={dis && !dar ? 'Mevcut portalı yeni sekmede açar' : undefined}
        aria-current={secili ? 'page' : undefined}
        onClick={onGit}
        className={cn(
          'flex h-9 items-center gap-2.5 rounded-md text-sm text-muted-foreground outline-none transition-colors lg:h-8',
          'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring',
          dar ? 'justify-center' : 'px-2.5',
          secili && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
        )}
      >
        <Ikon className={cn('size-4 shrink-0', secili && 'text-primary')} aria-hidden />
        <span className={dar ? 'sr-only' : 'min-w-0 truncate'}>{oge.ad}</span>
        {!dar && dis && <ExternalLink className="ml-auto size-3.5 shrink-0 opacity-60" aria-hidden />}
        {!dar && yakinda && <span className="ml-auto shrink-0 text-[11px] font-normal opacity-80">Yakında</span>}
        {dis && <span className="sr-only">(yeni sekmede açılır)</span>}
      </a>
    </Ipucu>
  )
}

interface MenuProps {
  sayfa: SayfaId
  /** null: hesap henüz okunmadı, öğeler gösterilmez. */
  yonetici: boolean | null
}

function MenuListesi({ sayfa, yonetici, dar = false, onGit }: MenuProps & { dar?: boolean; onGit?: () => void }) {
  return (
    <nav aria-label="Ana menü" className="flex-1 overflow-x-hidden overflow-y-auto px-2 py-3">
      {yonetici !== null &&
        gorunenMenu(yonetici).map((g, i) => (
          <div key={g.baslik} role="group" aria-label={g.baslik} className={cn(i > 0 && (dar ? 'mt-2 border-t border-sidebar-border pt-2' : 'mt-5'))}>
            {!dar && <p className="mb-1 truncate px-2.5 text-xs font-medium text-muted-foreground" aria-hidden>{g.baslik}</p>}
            <ul className="grid grid-cols-1 gap-0.5">
              {g.ogeler.map((o) => (
                <li key={o.id}><Oge oge={o} secili={o.id === sayfa} dar={dar} onGit={onGit} /></li>
              ))}
            </ul>
          </div>
        ))}
    </nav>
  )
}

/** Masaüstü: sabit sol menü, ikon moduna daralır. */
export function YanMenu({ dar, onDar, ...menu }: MenuProps & { dar: boolean; onDar: () => void }) {
  const etiket = dar ? 'Menüyü genişlet' : 'Menüyü daralt'
  return (
    <Tooltip.Provider delayDuration={150}>
      <aside
        className={cn(
          'sticky top-0 hidden h-svh shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex',
          'transition-[width] duration-200 motion-reduce:transition-none',
          dar ? 'w-14' : 'w-66',
        )}
      >
        <div className={cn('flex h-14 shrink-0 items-center border-b border-sidebar-border', dar ? 'justify-center' : 'justify-between pr-2 pl-4')}>
          {!dar && <span className="truncate font-semibold tracking-tight">GümrükPortal</span>}
          <Ipucu etkin={dar} metin={etiket}>
            <Button variant="ghost" size="icon-sm" onClick={onDar} aria-label={etiket} aria-expanded={!dar} className="text-muted-foreground">
              {dar ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
          </Ipucu>
        </div>
        <MenuListesi {...menu} dar={dar} />
      </aside>
    </Tooltip.Provider>
  )
}

/** Telefon ve tablet: üst çubuktaki düğmeyle açılan çekmece. */
export function MobilMenu({ acik, onAcik, ...menu }: MenuProps & { acik: boolean; onAcik: (a: boolean) => void }) {
  return (
    <Sheet open={acik} onOpenChange={onAcik}>
      <SheetContent side="left" className="gap-0 bg-sidebar text-sidebar-foreground data-[side=left]:w-72">
        <div className="flex h-14 shrink-0 items-center border-b border-sidebar-border px-4">
          <SheetTitle className="font-semibold tracking-tight">GümrükPortal</SheetTitle>
          <SheetDescription className="sr-only">Ekranlar arasında geçiş menüsü</SheetDescription>
        </div>
        <MenuListesi {...menu} onGit={() => onAcik(false)} />
      </SheetContent>
    </Sheet>
  )
}
