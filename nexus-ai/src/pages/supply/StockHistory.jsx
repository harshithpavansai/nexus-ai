import { useMemo, useState } from 'react'
import { ArrowUpRight, ArrowDownRight, History, Scale, RotateCcw } from 'lucide-react'
import { StatCard, Card, Table, Badge, Btn, SearchBox, Select, AreaCard, BarCard, DonutCard, statusTone } from '../../components/ui'
import { useApp } from '../../AppContext'
import { fmtStamp } from '../../utils'

const short = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
const TYPES = ['Weekly Update', 'PO Received', 'Item Created', 'Transfer']

export default function StockHistory() {
  const a = useApp()
  const empty = { q: '', sku: 'All', godown: 'All', type: 'All', from: '', to: '' }
  const [fl, setFl] = useState(empty)
  const f = (k) => (v) => setFl({ ...fl, [k]: typeof v === 'string' ? v : v.target.value })
  const skus = useMemo(() => [...new Map([...a.stockHistory].map((h) => [h.sku, h.item])).entries()].sort((x, y) => x[1].localeCompare(y[1])), [a.stockHistory])
  const rows = useMemo(() => {
    const t = fl.q.trim().toLowerCase()
    return a.stockHistory.filter((h) => (fl.sku === 'All' || h.sku === fl.sku) && (fl.godown === 'All' || h.godownId === fl.godown) && (fl.type === 'All' || h.type === fl.type)
      && (!fl.from || h.t.slice(0, 10) >= fl.from) && (!fl.to || h.t.slice(0, 10) <= fl.to) && (!t || [h.item, h.sku, h.remarks, h.type].join(' ').toLowerCase().includes(t)))
      .sort((x, y) => new Date(y.t) - new Date(x.t))
  }, [a.stockHistory, fl])
  const added = rows.filter((h) => h.change > 0).reduce((x, h) => x + h.change, 0)
  const removed = rows.filter((h) => h.change < 0).reduce((x, h) => x + h.change, 0)
  const trend = [...rows].reverse().map((h) => ({ name: short(h.t), quantity: h.current }))
  const byItem = Object.values(rows.reduce((m, h) => ({ ...m, [h.sku]: { name: h.sku, value: (m[h.sku]?.value || 0) + h.change } }), {}))
  const byType = Object.values(rows.reduce((m, h) => ({ ...m, [h.type]: { name: h.type, value: (m[h.type]?.value || 0) + Math.abs(h.change) } }), {})).filter((x) => x.value > 0)
  const gname = (id) => a.godowns.find((g) => g.id === id)?.name || 'Deleted godown'
  const filtered = JSON.stringify(fl) !== JSON.stringify(empty)
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={History} label="Entries" value={rows.length} />
        <StatCard icon={ArrowUpRight} label="Units Added" value={`+${added.toLocaleString()}`} tone="green" />
        <StatCard icon={ArrowDownRight} label="Units Removed" value={removed.toLocaleString()} tone="red" />
        <StatCard icon={Scale} label="Net Change" value={`${added + removed > 0 ? '+' : ''}${(added + removed).toLocaleString()}`} tone="violet" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          {fl.sku !== 'All'
            ? <AreaCard title={`Quantity over time: ${skus.find(([s]) => s === fl.sku)?.[1] || fl.sku}`} data={trend} keys={['quantity']} />
            : <BarCard title="Net stock change by item (units)" data={byItem} />}
        </div>
        <DonutCard title="Units moved by type" data={byType} height={230} />
      </div>
      <Card title="Stock History" action={
        <div className="flex flex-wrap gap-2">
          <SearchBox value={fl.q} onChange={f('q')} placeholder="Search remarks" />
          <Select label="Filter by item" value={fl.sku} onChange={f('sku')} options={[{ value: 'All', label: 'All items' }, ...skus.map(([s, n]) => ({ value: s, label: n }))]} />
          <Select label="Filter by godown" value={fl.godown} onChange={f('godown')} options={[{ value: 'All', label: 'All godowns' }, ...a.godowns.map((g) => ({ value: g.id, label: g.name }))]} />
          <Select label="Filter by type" value={fl.type} onChange={f('type')} options={[{ value: 'All', label: 'All types' }, ...TYPES]} />
          <input type="date" aria-label="From date" value={fl.from} onChange={f('from')} className="text-sm rounded-lg border border-slate-200 px-2 py-1.5 outline-none" />
          <input type="date" aria-label="To date" value={fl.to} onChange={f('to')} className="text-sm rounded-lg border border-slate-200 px-2 py-1.5 outline-none" />
          {filtered && <Btn onClick={() => setFl(empty)}><RotateCcw size={14} />Clear</Btn>}
        </div>}>
        <Table rows={rows} rowKey={(r) => r.id} empty="No stock history matches your filters" columns={[
          { key: 't', label: 'Date', render: fmtStamp }, { key: 'item', label: 'Item', render: (v, h) => <div><p className="font-medium">{v}</p><p className="text-xs text-slate-400">{h.sku}</p></div> },
          { key: 'godownId', label: 'Godown', render: gname },
          { key: 'type', label: 'Type', render: (v) => <Badge tone={statusTone(v)}>{v}</Badge> },
          { key: 'prev', label: 'Previous', render: (v) => v.toLocaleString() }, { key: 'current', label: 'Current', render: (v) => v.toLocaleString() },
          { key: 'change', label: 'Change', render: (v) => <span className={`font-medium ${v === 0 ? 'text-slate-500' : v > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{v > 0 ? '+' : ''}{v.toLocaleString()}</span> },
          { key: 'remarks', label: 'Remarks', render: (v) => <span className="whitespace-normal block max-w-xs">{v}</span> },
        ]} />
      </Card>
    </>
  )
}
