import { useState } from 'react'
import { Warehouse, Boxes, Gauge, CheckCircle2, Plus, Eye, Pencil, Trash2 } from 'lucide-react'
import { StatCard, Card, Table, Badge, Btn, SearchBox, Select, ProgressBar, statusTone } from '../../components/ui'
import Modal, { Field, SelectField } from '../../components/Modal'
import { useApp } from '../../AppContext'
import { money } from '../../utils'

const barTone = (u) => (u >= 90 ? 'red' : u >= 70 ? 'amber' : 'blue')

function GodownModal({ godown, onClose }) {
  const { seq, addGodown, editGodown, checkGodown } = useApp()
  const [f, setF] = useState(() => godown
    ? { code: godown.code, name: godown.name, location: godown.location, manager: godown.manager, phone: godown.phone, capacity: godown.capacity, status: godown.status }
    : { code: `GD-${String(seq.gd).padStart(3, '0')}`, name: '', location: '', manager: '', phone: '', capacity: '', status: 'Active' })
  const [tried, setTried] = useState(false)
  const errors = checkGodown(f, godown?.id)
  const e = (k) => (tried ? errors[k] : undefined)
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.value })
  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    const r = godown ? editGodown(godown.id, f) : addGodown(f)
    if (r.ok) onClose()
  }
  return (
    <Modal title={godown ? `Edit ${godown.name}` : 'Add Godown'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" onClick={save}>{godown ? 'Save changes' : 'Add godown'}</Btn></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Godown name" value={f.name} error={e('name')} onChange={set('name')} />
        <Field label="Code" value={f.code} error={e('code')} onChange={set('code')} />
      </div>
      <Field label="Location" value={f.location} error={e('location')} onChange={set('location')} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Manager" value={f.manager} error={e('manager')} onChange={set('manager')} />
        <Field label="Phone (optional)" value={f.phone} error={e('phone')} onChange={set('phone')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Capacity (units)" type="number" min="1" step="1" value={f.capacity} error={e('capacity')} onChange={set('capacity')} />
        <SelectField label="Status" value={f.status} onChange={set('status')} options={['Active', 'Inactive']} />
      </div>
    </Modal>
  )
}

function GodownView({ godown, onClose }) {
  const { inventory } = useApp()
  const items = inventory.filter((i) => i.godownId === godown.id)
  return (
    <Modal title={`${godown.name} (${godown.code})`} onClose={onClose} footer={<Btn onClick={onClose}>Close</Btn>}>
      <div className="grid grid-cols-2 gap-3 text-sm">
        {[['Location', godown.location], ['Manager', godown.manager], ['Phone', godown.phone || '—'], ['Status', godown.status], ['Capacity', `${godown.capacity.toLocaleString()} units`], ['Stored', `${godown.units.toLocaleString()} units (${godown.util}%)`], ['Stock value', money(godown.value)], ['SKUs', godown.items]]
          .map(([k, v]) => <div key={k}><p className="text-xs text-slate-500">{k}</p><p className="font-medium">{v}</p></div>)}
      </div>
      <ProgressBar value={Math.min(100, godown.util)} tone={barTone(godown.util)} />
      <div>
        <p className="text-sm font-medium mb-2">Items stored here</p>
        {items.length === 0 && <p className="text-sm text-slate-500">No items are stored in this godown.</p>}
        <ul className="divide-y divide-slate-100 text-sm">
          {items.map((i) => (
            <li key={i.sku} className="py-2 flex justify-between gap-3"><span>{i.item} <span className="text-xs text-slate-400">{i.sku}</span></span><span className="whitespace-nowrap">{i.stock.toLocaleString()} · <Badge tone={statusTone(i.status)}>{i.status}</Badge></span></li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}

export default function Godowns() {
  const a = useApp()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('All')
  const [modal, setModal] = useState(null) // { type: 'form' | 'view', godown? }
  const rows = a.godowns.filter((g) => (status === 'All' || g.status === status) && (!q || [g.name, g.code, g.location, g.manager].join(' ').toLowerCase().includes(q.toLowerCase())))
  const cap = a.godowns.reduce((x, g) => x + g.capacity, 0), units = a.godowns.reduce((x, g) => x + g.units, 0)
  const remove = (g) => { if (window.confirm(`Delete godown ${g.name}? This cannot be undone.`)) a.deleteGodown(g.id) }
  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Warehouse} label="Godowns" value={a.godowns.length} />
        <StatCard icon={CheckCircle2} label="Active Godowns" value={a.godowns.filter((g) => g.status === 'Active').length} tone="green" />
        <StatCard icon={Boxes} label="Units Stored" value={units.toLocaleString()} tone="violet" />
        <StatCard icon={Gauge} label="Capacity Used" value={`${cap ? Math.round((100 * units) / cap) : 0}%`} tone="amber" />
      </div>
      <Card title="Godowns" action={
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Search godowns" />
          <Select label="Filter by status" value={status} onChange={setStatus} options={['All', 'Active', 'Inactive']} />
          <Btn variant="primary" onClick={() => setModal({ type: 'form' })}><Plus size={16} />Add Godown</Btn>
        </div>}>
        <Table rows={rows} rowKey={(r) => r.id} empty="No godowns match your search" columns={[
          { key: 'code', label: 'Code' }, { key: 'name', label: 'Godown', render: (v) => <span className="font-medium">{v}</span> }, { key: 'location', label: 'Location' }, { key: 'manager', label: 'Manager' },
          { key: 'items', label: 'SKUs' }, { key: 'units', label: 'Units', render: (v) => v.toLocaleString() },
          { key: 'util', label: 'Utilisation', render: (v, r) => <div className="w-32"><div className="flex justify-between text-xs mb-1"><span>{v}%</span><span className="text-slate-400">of {r.capacity.toLocaleString()}</span></div><ProgressBar value={Math.min(100, v)} tone={barTone(v)} /></div> },
          { key: 'value', label: 'Value', render: money },
          { key: 'status', label: 'Status', render: (v) => <Badge tone={statusTone(v)}>{v}</Badge> },
          { key: 'act', label: '', render: (_, g) => (
            <div className="flex gap-1.5">
              <Btn aria-label={`View ${g.name}`} onClick={() => setModal({ type: 'view', godown: g })}><Eye size={14} />View</Btn>
              <Btn aria-label={`Edit ${g.name}`} onClick={() => setModal({ type: 'form', godown: g })}><Pencil size={14} />Edit</Btn>
              <Btn variant="danger" aria-label={`Delete ${g.name}`} onClick={() => remove(g)}><Trash2 size={14} />Delete</Btn>
            </div>) },
        ]} />
      </Card>
      {modal?.type === 'form' && <GodownModal godown={modal.godown} onClose={() => setModal(null)} />}
      {modal?.type === 'view' && <GodownView godown={a.godowns.find((g) => g.id === modal.godown.id) || modal.godown} onClose={() => setModal(null)} />}
    </>
  )
}
