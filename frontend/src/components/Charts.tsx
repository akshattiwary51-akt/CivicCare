import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export const PALETTE = ['#1c7f4e', '#2563eb', '#f59e0b', '#8b5cf6', '#e5484d', '#0891b2', '#84cc16', '#64748b']
const axis = { fontSize: 12, fill: '#5b6b62' }

export const TrendChart = ({ data, keys }: { data: Record<string, number | string>[]; keys: { key: string; label: string }[] }) => (
  <ResponsiveContainer width="100%" height={260}>
    <AreaChart data={data} margin={{ left: -16, right: 8, top: 8 }}>
      <CartesianGrid stroke="#e3ebe6" vertical={false} />
      <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={false} />
      <YAxis tick={axis} tickLine={false} axisLine={false} />
      <Tooltip />
      <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      {keys.map((k, i) => <Area key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={PALETTE[i]} fill={PALETTE[i]} fillOpacity={0.12} strokeWidth={2} />)}
    </AreaChart>
  </ResponsiveContainer>
)
export const HBar = ({ data, color = PALETTE[0], height = 280 }: { data: { name: string; value: number }[]; color?: string; height?: number }) => (
  <ResponsiveContainer width="100%" height={height}>
    <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
      <CartesianGrid stroke="#e3ebe6" horizontal={false} />
      <XAxis type="number" tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
      <YAxis type="category" dataKey="name" width={150} tick={axis} tickLine={false} axisLine={false} />
      <Tooltip cursor={{ fill: '#f6f9f7' }} />
      <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} barSize={16} />
    </BarChart>
  </ResponsiveContainer>
)
export const Donut = ({ data }: { data: { name: string; value: number }[] }) => (
  <ResponsiveContainer width="100%" height={240}>
    <PieChart>
      <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
        {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
      </Pie>
      <Tooltip /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
    </PieChart>
  </ResponsiveContainer>
)
