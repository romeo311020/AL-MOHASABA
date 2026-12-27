import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from '../domain/format'
import { today } from '../domain/format'

const label = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'short', timeZone: 'UTC' })
const compact = new Intl.NumberFormat('en', { notation: 'compact' })

/** Last six calendar months, including months with no collections. */
export default function CollectionsChart({ months }: { months: { month: string; amount: number }[] }) {
  const [year, month] = today().split('-').map(Number)
  const byMonth = new Map(months.map((m) => [m.month, m.amount]))
  const data = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 6 + i, 1))
    return { name: label.format(d), amount: byMonth.get(d.toISOString().slice(0, 7)) ?? 0 }
  })
  return (
    <div className="chart" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="name" reversed tickLine={false} axisLine={false} interval={0} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
          <YAxis orientation="right" width={44} tickLine={false} axisLine={false} tickFormatter={(v: number) => compact.format(v)} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
          <Tooltip cursor={{ fill: 'var(--soft)' }} formatter={(v) => [money(Number(v)), 'المحصّل']} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, direction: 'rtl' }} labelStyle={{ color: 'var(--text)' }} />
          <Bar dataKey="amount" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={34} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
