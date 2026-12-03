import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, ArrowUpDown, RotateCcw } from 'lucide-react'
import { Card, Table, Badge, Btn, SearchBox, Select, statusTone } from '../../components/ui'
import Modal, { Field, SelectField } from '../../components/Modal'
import PurchaseOrderModal from '../../components/modals/PurchaseOrderModal'
import { useApp } from '../../AppContext'
import { money, currencySymbol, fmtDay } from '../../utils'

const SORTS = [
  { value: 'item', label: 'Name' }, { value: 'sku', label: 'SKU' }, { value: 'stock', label: 'Stock' }, { value: 'value', label: 'Stock value' },
  { value: 'days', label: 'Days left' }, { value: 'unitCost', label: 'Unit cost' }, { value: 'updatedAt', label: 'Recently updated' },
]

function ItemModal({ item, onClose }) {
  const { godowns, inventory, supplierStats, addItem, editItem, checkItem } = useApp()
  const [f, setF] = useState(() => item
    ? { sku: item.sku, item: item.item, category: item.category, supplier: item.supplier, godownId: item.godownId, unitCost: item.unitCost, reorder: item.reorder, burn: item.burn, stock: item.stock }
    : { sku: '', item: '', category: '', supplier: '', godownId: godowns.find((g) => g.status === 'Active')?.id || '', unitCost: '', reorder: '', burn: '', stock: '' })
  const [tried, setTried] = useState(false)
  const errors = checkItem(f, !!item)
  const e = (k) => (tried ? errors[k] : undefined)
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.value })
  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    const r = item ? editItem(item.sku, f) : addItem(f)
    if (r.ok) onClose()
  }
  const cats = [...new Set(inventory.map((i) => i.category))]
  return (
    <Modal title={item ? `Edit ${item.item}` : 'Add Inventory Item'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" onClick={save}>{item ? 'Save changes' : 'Add item'}</Btn></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="SKU" value={f.sku} disabled={!!item} error={e('sku')} onChange={(ev) => setF({ ...f, sku: ev.target.value.toUpperCase() })} />
        <Field label="Item name" value={f.item} error={e('item')} onChange={set('item')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Category" list="inv-cats" value={f.category} error={e('category')} onChange={set('category')} />
        <Field label="Supplier" list="inv-sups" value={f.supplier} error={e('supplier')} onChange={set('supplier')} />
      </div>
      <datalist id="inv-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="inv-sups">{supplierStats.map((s) => <option key={s.name} value={s.name} />)}</datalist>
      <SelectField label="Godown" value={f.godownId} error={e('godownId')} onChange={set('godownId')}
        options={[{ value: '', label: 'Select a godown' }, ...godowns.filter((g) => g.status === 'Active' || g.id === item?.godownId).map((g) => ({ value: g.id, label: `${g.name} (${g.code})` }))]} />
      <div className="grid grid-cols-2 gap-4">
        <Field label={`Unit cost (${currencySymbol()})`} type="number" min="0" step="0.01" value={f.unitCost} error={e('unitCost')} onChange={set('unitCost')} />
        {item
          ? <div><span className="text-sm font-medium text-slate-700">Current stock</span><p className="mt-1.5 px-3 py-2 text-sm rounded-lg bg-slate-50 border border-slate-100">{item.stock.toLocaleString()}</p></div>
          : <Field label="Opening stock" type="number" min="0" step="1" value={f.stock} error={e('stock')} onChange={set('stock')} />}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Reorder level" type="number" min="1" step="1" value={f.reorder} error={e('reorder')} onChange={set('reorder')} />
        <Field label="Avg. daily usage" type="number" min="0" step="0.1" value={f.burn} error={e('burn')} onChange={set('burn')} hint="Used to estimate days of stock left" />
      </div>
      {item && <p className="text-xs text-slate-400">To change the quantity, use Weekly Update (physical count) or receive a purchase order. That keeps the stock history accurate.</p>}
    </Modal>
  )
}

export default function Inventory() {
  const a = useApp()
  const empty = { q: '', category: 'All', godown: 'All', status: 'All', supplier: 'All' }
  const [fl, setFl] = useState(empty)
  const [sort, setSort] = useState('item')
  const [dir, setDir] = useState('asc')
  const [modal, setModal] = useState(null) // { type: 'item' | 'po', item? }
  const opts = (k) => ['All', ...new Set(a.inventory.map((i) => i[k]))]
  const rows = useMemo(() => {
    const t = fl.q.trim().toLowerCase()
    const list = a.inventory.filter((i) => (!t || [i.sku, i.item, i.supplier, i.category, i.godown].join(' ').toLowerCase().includes(t))
      && (fl.category === 'All' || i.category === fl.category) && (fl.godown === 'All' || i.godownId === fl.godown)
      && (fl.status === 'All' || i.status === fl.status) && (fl.supplier === 'All' || i.supplier === fl.supplier))
    const m = dir === 'asc' ? 1 : -1
    return [...list].sort((x, y) => (typeof x[sort] === 'string' ? x[sort].localeCompare(y[sort]) : x[sort] - y[sort]) * m)
  }, [a.inventory, fl, sort, dir])
  const f = (k) => (v) => setFl({ ...fl, [k]: v })
  const filtered = JSON.stringify(fl) !== JSON.stringify(empty)
  const remove = (i) => { if (window.confirm(`Delete ${i.item} (${i.sku})? Its stock history is kept.`)) a.deleteItem(i.sku) }
  return (
    <>
      <Card title="Inventory Items" action={<Btn variant="primary" onClick={() => setModal({ type: 'item' })}><Plus size={16} />Add Item</Btn>}>
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <SearchBox value={fl.q} onChange={f('q')} placeholder="Search SKU, item, supplier" />
          <Select label="Filter by category" value={fl.category} onChange={f('category')} options={opts('category').map((v) => ({ value: v, label: v === 'All' ? 'All categories' : v }))} />
          <Select label="Filter by godown" value={fl.godown} onChange={f('godown')} options={[{ value: 'All', label: 'All godowns' }, ...a.godowns.map((g) => ({ value: g.id, label: g.name }))]} />
          <Select label="Filter by status" value={fl.status} onChange={f('status')} options={[{ value: 'All', label: 'All statuses' }, 'In Stock', 'Low Stock', 'Critical', 'Restocking']} />
          <Select label="Filter by supplier" value={fl.supplier} onChange={f('supplier')} options={opts('supplier').map((v) => ({ value: v, label: v === 'All' ? 'All suppliers' : v }))} />
          <span className="text-sm text-slate-400 ml-1">Sort</span>
          <Select label="Sort by" value={sort} onChange={setSort} options={SORTS} />
          <Btn aria-label="Toggle sort direction" onClick={() => setDir(dir === 'asc' ? 'desc' : 'asc')}><ArrowUpDown size={14} />{dir === 'asc' ? 'Ascending' : 'Descending'}</Btn>
          {filtered && <Btn onClick={() => setFl(empty)}><RotateCcw size={14} />Clear filters</Btn>}
        </div>
        <p className="text-xs text-slate-400 mb-2">Showing {rows.length} of {a.inventory.length} items</p>
        <Table rows={rows} rowKey={(r) => r.sku} empty="No inventory items match your filters" columns={[
          { key: 'sku', label: 'SKU' }, { key: 'item', label: 'Item', render: (v) => <span className="font-medium">{v}</span> }, { key: 'category', label: 'Category' },
          { key: 'godown', label: 'Godown' }, { key: 'supplier', label: 'Supplier' },
          { key: 'stock', label: 'In stock', render: (v) => v.toLocaleString() }, { key: 'reorder', label: 'Reorder', render: (v) => v.toLocaleString() },
          { key: 'days', label: 'Days left', render: (v) => (v >= 999 ? '—' : v) },
          { key: 'unitCost', label: 'Unit cost', render: money }, { key: 'value', label: 'Value', render: money },
          { key: 'status', label: 'Status', render: (v) => <Badge tone={statusTone(v)}>{v}</Badge> },
          { key: 'updatedAt', label: 'Updated', render: (v) => fmtDay(v) },
          { key: 'act', label: '', render: (_, i) => (
            <div className="flex gap-1.5">
              <Btn variant="soft" onClick={() => setModal({ type: 'po', item: i })}>Reorder</Btn>
              <Btn aria-label={`Edit ${i.item}`} onClick={() => setModal({ type: 'item', item: i })}><Pencil size={14} />Edit</Btn>
              <Btn variant="danger" aria-label={`Delete ${i.item}`} onClick={() => remove(i)}><Trash2 size={14} />Delete</Btn>
            </div>) },
        ]} />
      </Card>
      {modal?.type === 'item' && <ItemModal item={modal.item} onClose={() => setModal(null)} />}
      {modal?.type === 'po' && <PurchaseOrderModal initial={{ sku: modal.item.sku }} onClose={() => setModal(null)} />}
    </>
  )
}
