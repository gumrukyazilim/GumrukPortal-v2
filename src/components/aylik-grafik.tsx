import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AracSatiri } from '@/lib/arac'

interface Ay {
  etiket: string
  tam: string
  adet: number
}

function Ipucu({ active, payload }: { active?: boolean; payload?: readonly { payload?: Ay }[] }) {
  const ay = payload?.[0]?.payload
  if (!active || !ay) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <div className="text-muted-foreground">{ay.tam}</div>
      <div className="font-medium">{ay.adet} araç</div>
    </div>
  )
}

const EKSEN_YAZI = { fontSize: 12, fill: 'var(--muted-foreground)' }

export default function AylikGrafik({ satirlar, bugun }: { satirlar: AracSatiri[]; bugun: Date }) {
  const aylar = useMemo<Ay[]>(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const ay = new Date(bugun.getFullYear(), bugun.getMonth() - 11 + i, 1)
        return {
          etiket: ay.toLocaleDateString('tr-TR', { month: 'short' }),
          tam: ay.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }),
          adet: satirlar.filter(
            (s) => s.gelis?.getFullYear() === ay.getFullYear() && s.gelis.getMonth() === ay.getMonth(),
          ).length,
        }
      }),
    [satirlar, bugun],
  )

  return (
    <>
      <div className="h-56" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 224 }}>
          <BarChart data={aylar} margin={{ top: 8, right: 4, bottom: 0, left: -24 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="etiket" tickLine={false} axisLine={false} tick={EKSEN_YAZI} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={EKSEN_YAZI} />
            <Tooltip content={<Ipucu />} cursor={{ fill: 'var(--muted)', opacity: 0.5 }} />
            <Bar dataKey="adet" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Aylık gelen araç sayısı</caption>
        <tbody>
          {aylar.map((a) => (
            <tr key={a.tam}>
              <th scope="row">{a.tam}</th>
              <td>{a.adet}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
