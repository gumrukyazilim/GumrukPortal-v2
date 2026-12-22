import { Columns3, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface Props {
  sutunlar: { id: string; ad: string; acik: boolean }[]
  onDegistir: (id: string, acik: boolean) => void
  onSifirla: () => void
}

export function SutunMenusu({ sutunlar, onDegistir, onSifirla }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Columns3 /> Sütunlar
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Görünen sütunlar</DropdownMenuLabel>
        {sutunlar.map((s) => (
          <DropdownMenuCheckboxItem
            key={s.id}
            checked={s.acik}
            onCheckedChange={(a) => onDegistir(s.id, a)}
            // Birden çok sütun seçilebilsin diye menü açık kalır.
            onSelect={(e) => e.preventDefault()}
          >
            {s.ad}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSifirla}>
          <RotateCcw /> Varsayılana dön
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
