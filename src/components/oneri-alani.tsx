import { useId, useState, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { oneriler, type Aday } from '@/lib/oneriler'

/**
 * Serbest yazılan alan + altında görünen öneri listesi. Telefonda yerel `datalist` fark edilmediği için.
 * Liste dokununca, yazınca veya aşağı okla açılır; listede olmayan değer aynen kalır.
 */
export function OneriAlani({ etiket, deger, onDegis, adaylar, className, ara = oneriler, tamam }: {
  etiket: string
  deger: string
  onDegis: (deger: string) => void
  adaylar: (Aday & { aciklama?: string; ek?: string })[]
  className?: string
  /** Yazılan değer eksiksizse liste kapanır (alttaki düğmeleri örtmesin); dokununca yine açılır. */
  tamam?: (deger: string) => boolean
  /** Süzme ve sıralama; verilmezse metin araması. */
  ara?: (adaylar: (Aday & { aciklama?: string; ek?: string })[], deger: string) => (Aday & { aciklama?: string; ek?: string })[]
}) {
  const id = useId()
  const [istek, setIstek] = useState(false)
  const [vurgu, setVurgu] = useState(-1)
  const liste = istek ? ara(adaylar, deger) : []
  // Tek sonuç yazılanın kendisiyse gösterecek bir şey yok.
  const acik = liste.length > 0 && !(liste.length === 1 && liste[0].deger === deger)

  const kapat = () => {
    setIstek(false)
    setVurgu(-1)
  }
  const sec = (a: Aday) => {
    onDegis(a.deger)
    kapat()
  }
  const tus = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!acik) return setIstek(true)
      const yeni = (vurgu + (e.key === 'ArrowDown' ? 1 : liste.length - (vurgu < 0 ? 0 : 1))) % liste.length
      setVurgu(yeni)
      document.getElementById(`${id}-${yeni}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && acik && liste[vurgu]) {
      e.preventDefault()
      sec(liste[vurgu])
    } else if (e.key === 'Escape') kapat()
  }

  return (
    <div className={`grid gap-1 ${className ?? ''}`}>
      <label htmlFor={id} className="text-xs text-muted-foreground">{etiket}</label>
      <div className="relative">
        <Input
          id={id} role="combobox" aria-expanded={acik} aria-controls={`${id}-liste`} aria-autocomplete="list"
          aria-activedescendant={acik && vurgu >= 0 ? `${id}-${vurgu}` : undefined}
          autoComplete="off" value={deger}
          onChange={(e) => {
            onDegis(e.target.value)
            setIstek(!tamam?.(e.target.value))
            setVurgu(-1)
          }}
          onClick={() => setIstek(true)} onBlur={kapat} onKeyDown={tus}
        />
        {acik && (
          <ul
            id={`${id}-liste`} role="listbox" aria-label={`${etiket} önerileri`}
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-52 overflow-y-auto overscroll-contain rounded-lg border bg-popover py-1 shadow-lg"
            onMouseDown={(e) => e.preventDefault()}
          >
            {liste.map((a, i) => (
              <li
                key={a.deger} id={`${id}-${i}`} role="option" aria-selected={i === vurgu}
                className={`cursor-pointer px-3 py-2 text-sm break-words hover:bg-muted ${i === vurgu ? 'bg-muted' : ''}`}
                onClick={() => sec(a)}
              >
                {a.deger}
                {a.aciklama && <span className="block text-xs text-muted-foreground">{a.aciklama}</span>}
                {a.ek && <span className="line-clamp-3 block text-xs text-muted-foreground">{a.ek}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
