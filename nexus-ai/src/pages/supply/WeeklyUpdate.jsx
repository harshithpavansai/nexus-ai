import { useRef, useState } from 'react'
import { ClipboardCheck, Wand2, RotateCcw } from 'lucide-react'
import { Card, Table, Btn, Select, Badge } from '../../components/ui'
import { Field } from '../../components/Modal'
import { useApp } from '../../AppContext'
import { uid, today, fmtDay } from '../../utils'

const cell = 'w-28 px-2 py-1.5 text-sm rounded-lg border border-slate-200 focus:border-blue-500 outline-none'

export default function WeeklyUpdate() {
  const a = useApp()
  const [date, setDate] = useState(today())
  const [godown, setGodown] = useState('All')
  const [rows, setRows] = useState({}) // sku -> { physical, remarks }
  const [tried, setTried] = useState(false)
  const batch = useRef(uid('wk')) // one id per form; a repeated submit of the same form is rejected by the context
  const list = a.inventory.filter((i) => godown === 'All' || i.godownId === godown)
  const lastCount = (sku) => a.stockHistory.filter((h) => h.sku === sku && h.type === 'Weekly Update').map((h) => h.t).sort().pop()
  const set = (sku, k, v) => setRows({ ...rows, [sku]: { ...rows[sku], [k]: v } })
  const payload = Object.entries(rows).map(([sku, r]) => ({ sku, physical: r.physical ?? '', remarks: r.remarks || '' }))
  const errors = a.checkWeekly({ date, rows: payload })
  const diffOf = (i) => { const p = rows[i.sku]?.physical; return p === '' || p === undefined || !Number.isFinite(Number(p)) ? null : Number(p) - i.stock }
  const entered = payload.filter((r) => r.physical !== '')
  const diffs = a.inventory.map((i) => diffOf(i)).filter((x) => x !== null)
  const net = diffs.reduce((x, y) => x + y, 0)
  const apply = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    const r = a.applyWeeklyUpdate({ date, rows: payload, batch: batch.current })
    if (r.ok) { setRows({}); setTried(false); batch.current = uid('wk') }
  }
  const fill = () => setRows(list.reduce((m, i) => ({ ...m, [i.sku]: { ...rows[i.sku], physical: String(i.stock) } }), rows))
  return (
    <Card title="Weekly Stock Update" action={
      <div className="flex flex-wrap items-center gap-2">
        <Select label="Filter by godown" value={godown} onChange={setGodown} options={[{ value: 'All', label: 'All godowns' }, ...a.godowns.map((g) => ({ value: g.id, label: g.name }))]} />
        <Btn onClick={fill}><Wand2 size={14} />Fill with system qty</Btn>
        <Btn onClick={() => { setRows({}); setTried(false) }} disabled={!entered.length}><RotateCcw size={14} />Clear</Btn>
      </div>}>
      <div className="flex flex-wrap items-end gap-4 mb-4">
        <div className="w-48"><Field label="Count date" type="date" max={today()} value={date} error={tried ? errors.date : undefined} onChange={(e) => setDate(e.target.value)} /></div>
        <p className="text-sm text-slate-500 pb-2">Enter the physical count for each item. Leave a row blank to skip it. Differences are calculated against system stock and applied on confirm.</p>
      </div>
      <Table rows={list} rowKey={(r) => r.sku} columns={[
        { key: 'item', label: 'Item', render: (v, i) => <div><p className="font-medium">{v}</p><p className="text-xs text-slate-400">{i.sku}</p></div> },
        { key: 'godown', label: 'Godown' },
        { key: 'stock', label: 'System qty', render: (v) => v.toLocaleString() },
        { key: 'physical', label: 'Physical count', render: (_, i) => <input type="number" min="0" step="1" aria-label={`Physical count for ${i.sku}`} className={cell + (tried && errors[i.sku] ? ' !border-rose-400' : '')} value={rows[i.sku]?.physical ?? ''} onChange={(e) => set(i.sku, 'physical', e.target.value)} /> },
        { key: 'diff', label: 'Difference', render: (_, i) => { const d = diffOf(i); return d === null ? <span className="text-slate-300">—</span> : <span className={`font-medium ${d === 0 ? 'text-slate-500' : d > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{d > 0 ? '+' : ''}{d.toLocaleString()} <span className="text-xs font-normal">({i.stock ? `${d > 0 ? '+' : ''}${((100 * d) / i.stock).toFixed(1)}%` : 'new'})</span></span> } },
        { key: 'remarks', label: 'Remarks', render: (_, i) => <div><input aria-label={`Remarks for ${i.sku}`} placeholder="Optional" className={cell + ' !w-56' + (tried && errors[i.sku] ? ' !border-rose-400' : '')} value={rows[i.sku]?.remarks ?? ''} onChange={(e) => set(i.sku, 'remarks', e.target.value)} />{tried && errors[i.sku] && <p role="alert" className="text-xs text-rose-600 mt-1">{errors[i.sku]}</p>}</div> },
        { key: 'last', label: 'Last counted', render: (_, i) => { const t = lastCount(i.sku); return t ? fmtDay(t) : <Badge>Never</Badge> } },
      ]} />
      <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
        <p className="text-sm text-slate-600">
          <b>{entered.length}</b> counted · <b>{diffs.filter((d) => d !== 0).length}</b> with differences · net <b className={net < 0 ? 'text-rose-600' : net > 0 ? 'text-emerald-600' : ''}>{net > 0 ? '+' : ''}{net.toLocaleString()}</b> units
          {tried && errors.form && <span role="alert" className="text-rose-600 ml-3">{errors.form}</span>}
        </p>
        <Btn variant="primary" onClick={apply}><ClipboardCheck size={16} />Apply stock update</Btn>
      </div>
    </Card>
  )
}
