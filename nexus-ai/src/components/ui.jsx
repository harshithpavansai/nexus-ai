import { useState } from 'react'
import { Search, ArrowUpRight, ArrowDownRight, Target } from 'lucide-react'
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export const COLORS = ['#2563EB', '#7C3AED', '#38BDF8', '#A78BFA', '#94A3B8']

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold text-slate-900">{title}</h1><p className="text-sm text-slate-500 mt-1">{subtitle}</p></div>
    {children}
  </div>
)

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`bg-white rounded-2xl shadow-card border border-slate-100 p-5 ${className}`}>
    {(title || action) && (
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-slate-900">{title}</h3>{action}
      </div>
    )}
    {children}
  </section>
)

export const StatCard = ({ icon: Icon, label, value, delta, deltaLabel = 'vs last month', tone = 'blue' }) => {
  const tones = { blue: 'bg-blue-50 text-blue-600', violet: 'bg-violet-50 text-violet-600', red: 'bg-rose-50 text-rose-600', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600' }
  const up = delta && !delta.startsWith('-')
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
          {delta && (
            <p className={`text-xs mt-2 flex items-center gap-1 font-medium ${up ? 'text-emerald-600' : 'text-rose-600'}`}>
              {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{delta} <span className="text-slate-400 font-normal">{deltaLabel}</span>
            </p>
          )}
        </div>
        <div className={`p-2.5 rounded-xl ${tones[tone]}`}><Icon size={20} /></div>
      </div>
    </Card>
  )
}

const badgeTones = {
  green: 'bg-emerald-50 text-emerald-700', red: 'bg-rose-50 text-rose-700', amber: 'bg-amber-50 text-amber-700',
  blue: 'bg-blue-50 text-blue-700', violet: 'bg-violet-50 text-violet-700', gray: 'bg-slate-100 text-slate-600',
}
export const Badge = ({ tone = 'gray', children }) => (
  <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${badgeTones[tone]}`}>{children}</span>
)
export const statusTone = (s) => ({ Critical: 'red', High: 'red', Overdue: 'red', Abandoned: 'amber', Low: 'amber', 'Low Stock': 'amber', Medium: 'amber', Delayed: 'amber', Pending: 'amber', Busy: 'amber', Good: 'green', Healthy: 'green', Paid: 'green', Recovered: 'green', Received: 'green', Completed: 'green', Available: 'green', 'In Stock': 'green', 'On track': 'green', 'In progress': 'blue', 'On Job': 'blue', Restocking: 'blue', Scheduled: 'blue', 'Off Duty': 'gray', 'On leave': 'gray', Approved: 'blue', Draft: 'gray', Cancelled: 'red', Active: 'green', Inactive: 'gray', 'No data': 'gray', 'PO Received': 'green', 'Weekly Update': 'blue', 'Item Created': 'violet', Transfer: 'gray' }[s] || 'gray')

export function DataTable({ title, columns, rows, filterKey, filterOptions, searchable = true, rowClass, actions }) {
  const [q, setQ] = useState('')
  const [f, setF] = useState('All')
  const options = filterKey ? ['All', ...(filterOptions || new Set(rows.map((r) => r[filterKey])))] : []
  const shown = rows.filter((r) =>
    (f === 'All' || r[filterKey] === f) && (!q || Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase())))
  return (
    <Card title={title} action={
      <div className="flex flex-wrap gap-2">
        {actions}
        {searchable && (
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="w-32 sm:w-40 pl-8 pr-2 py-1.5 text-sm rounded-lg border border-slate-200 focus:border-blue-500 outline-none" />
          </div>
        )}
        {filterKey && (
          <select value={f} onChange={(e) => setF(e.target.value)} className="text-sm rounded-lg border border-slate-200 px-2 py-1.5 outline-none">
            {options.map((o) => <option key={o}>{o}</option>)}
          </select>
        )}
      </div>}>
      <div className="overflow-x-auto -mx-5">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs uppercase text-slate-500 border-y border-slate-100 bg-slate-50/60">
            {columns.map((c) => <th key={c.key} className="px-5 py-2.5 font-medium whitespace-nowrap">{c.label}</th>)}
          </tr></thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i} className={`border-b border-slate-50 hover:bg-slate-50/60 ${rowClass ? rowClass(r) : ''}`}>
                {columns.map((c) => <td key={c.key} className="px-5 py-3 whitespace-nowrap">{c.render ? c.render(r[c.key], r) : r[c.key]}</td>)}
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={columns.length} className="px-5 py-6 text-center text-slate-400">No results</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

const tip = { borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }
export const AreaCard = ({ title, data, x = 'name', keys = ['value'], height = 260, action }) => (
  <Card title={title} action={action}>
    <div style={{ height }}><ResponsiveContainer>
      <AreaChart data={data}>
        <defs>{keys.map((k, i) => <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={COLORS[i]} stopOpacity={0.25} /><stop offset="100%" stopColor={COLORS[i]} stopOpacity={0} /></linearGradient>)}</defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey={x} tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} width={40} />
        <Tooltip contentStyle={tip} />
        {keys.map((k, i) => <Area key={k} type="monotone" dataKey={k} stroke={COLORS[i]} strokeWidth={2} fill={`url(#g-${k})`} />)}
      </AreaChart>
    </ResponsiveContainer></div>
  </Card>
)

export const BarCard = ({ title, data, x = 'name', keys = ['value'], height = 260 }) => (
  <Card title={title}>
    <div style={{ height }}><ResponsiveContainer>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey={x} tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} width={40} />
        <Tooltip contentStyle={tip} cursor={{ fill: '#f1f5f9' }} />
        {keys.map((k, i) => <Bar key={k} dataKey={k} fill={COLORS[i]} radius={[6, 6, 0, 0]} maxBarSize={32} />)}
      </BarChart>
    </ResponsiveContainer></div>
  </Card>
)

export const DonutCard = ({ title, data, height = 200 }) => (
  <Card title={title}>
    <div style={{ height }}><ResponsiveContainer>
      <PieChart><Pie data={data} dataKey="value" innerRadius={55} outerRadius={80} paddingAngle={3}>
        {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
      </Pie><Tooltip contentStyle={tip} /></PieChart>
    </ResponsiveContainer></div>
    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
      {data.map((d, i) => <span key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600"><i className="h-2 w-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{d.name}</span>)}
    </div>
  </Card>
)

export const ProgressBar = ({ value, tone = 'blue' }) => (
  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
    <div className={`h-full rounded-full ${{ blue: 'bg-blue-600', violet: 'bg-violet-600', red: 'bg-rose-500', amber: 'bg-amber-500' }[tone]}`} style={{ width: `${value}%` }} />
  </div>
)

export const ActivityList = ({ items }) => (
  <ul className="space-y-4">
    {items.map((a, i) => (
      <li key={i} className="flex gap-3">
        <span className="mt-1.5 h-2 w-2 rounded-full bg-violet-500 shrink-0" />
        <div><p className="text-sm text-slate-800">{a.text}</p><p className="text-xs text-slate-400">{a.time}</p></div>
      </li>
    ))}
  </ul>
)

export const Btn = ({ variant = 'ghost', className = '', ...p }) => (
  <button {...p} className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${{ primary: 'bg-blue-600 text-white hover:bg-blue-700', ghost: 'border border-slate-200 text-slate-700 hover:bg-slate-50', soft: 'bg-blue-50 text-blue-700 hover:bg-blue-100', danger: 'border border-rose-200 text-rose-600 hover:bg-rose-50' }[variant]} ${className}`} />
)

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {tabs.map((t) => (
      <button key={t.value} onClick={() => onChange(t.value)} className={`px-3.5 py-1.5 rounded-full text-sm font-medium border ${value === t.value ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
        {t.label}{t.count != null && <span className="ml-1.5 opacity-70">{t.count}</span>}
      </button>
    ))}
  </div>
)

export const FocusBanner = ({ text }) => (
  <div className="flex items-center gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
    <Target size={18} className="shrink-0" /><span><b>Top priority:</b> {text}</span>
  </div>
)

export const HIGHLIGHT = 'bg-violet-50 ring-1 ring-inset ring-violet-300'

// Plain table (no built-in search / filter) for pages that manage their own filters and sorting.
export const Table = ({ columns, rows, rowKey, rowClass, empty = 'No results' }) => (
  <div className="overflow-x-auto -mx-5">
    <table className="w-full text-sm">
      <thead><tr className="text-left text-xs uppercase text-slate-500 border-y border-slate-100 bg-slate-50/60">
        {columns.map((c) => <th key={c.key} className="px-5 py-2.5 font-medium whitespace-nowrap">{c.label}</th>)}
      </tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={rowKey ? rowKey(r) : i} className={`border-b border-slate-50 hover:bg-slate-50/60 ${rowClass ? rowClass(r) : ''}`}>
            {columns.map((c) => <td key={c.key} className="px-5 py-3 whitespace-nowrap">{c.render ? c.render(r[c.key], r) : r[c.key]}</td>)}
          </tr>
        ))}
        {!rows.length && <tr><td colSpan={columns.length} className="px-5 py-6 text-center text-slate-400">{empty}</td></tr>}
      </tbody>
    </table>
  </div>
)

// Search box + select used by the management tabs; matches the look of DataTable's controls.
export const SearchBox = ({ value, onChange, placeholder = 'Search' }) => (
  <div className="relative">
    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="w-40 sm:w-52 pl-8 pr-2 py-1.5 text-sm rounded-lg border border-slate-200 focus:border-blue-500 outline-none" />
  </div>
)
export const Select = ({ value, onChange, options, label }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="text-sm rounded-lg border border-slate-200 px-2 py-1.5 outline-none bg-white">
    {options.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
  </select>
)
