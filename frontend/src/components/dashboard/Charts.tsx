import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { CallTrendPoint, NamedValue } from '../../types'

const brand = '#267443'
const darkGreen = '#124626'
const palette = ['#267443', '#75a987', '#bcdfc5', '#8a5a10', '#b23c3c', '#5d6a62']

const axisTick = { fontSize: 11, fill: '#5d6a62' }
const tooltipStyle = { fontSize: 12, border: '1px solid #e3e7e2', borderRadius: 2 }

export function CallTrendChart({ data }: { data: CallTrendPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -20 }}>
        <CartesianGrid stroke="#eef1ed" vertical={false} />
        <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
        <YAxis tick={axisTick} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Line type="monotone" dataKey="calls" name="Calls" stroke={darkGreen} strokeWidth={2} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="answered" name="Answered" stroke={brand} strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function HorizontalBarChart({ data, unit = '' }: { data: NamedValue[]; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 42)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="#eef1ed" horizontal={false} />
        <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} unit={unit} />
        <YAxis type="category" dataKey="name" width={140} tick={axisTick} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="value" name="Count" fill={brand} barSize={14} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function SuccessRateChart({ data }: { data: NamedValue[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={58}
          outerRadius={88}
          paddingAngle={1}
        >
          {data.map((entry, index) => (
            <Cell key={entry.name} fill={palette[index % palette.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
      </PieChart>
    </ResponsiveContainer>
  )
}

export function ChartLegend({ data }: { data: NamedValue[] }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
      {data.map((entry, index) => (
        <span key={entry.name} className="inline-flex items-center gap-2 text-xs text-ink-600">
          <span className="h-2 w-2" style={{ backgroundColor: palette[index % palette.length] }} aria-hidden="true" />
          {entry.name} · {entry.value}%
        </span>
      ))}
    </div>
  )
}
