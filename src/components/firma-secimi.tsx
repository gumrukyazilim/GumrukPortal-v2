import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TUM_FIRMALAR } from '@/lib/sabitler'

export function FirmaSecimi({ firmalar, deger, onSec }: { firmalar: string[]; deger: string; onSec: (f: string) => void }) {
  return (
    <Select value={deger} onValueChange={onSec}>
      <SelectTrigger className="w-60" aria-label="Firma filtresi"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={TUM_FIRMALAR}>Tüm firmalar</SelectItem>
        {firmalar.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
