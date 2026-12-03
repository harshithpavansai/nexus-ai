import { useRef, useState } from 'react'
import Modal, { Field, SelectField } from '../Modal'
import { Btn } from '../ui'
import { useApp } from '../../AppContext'
import { addDays, money, currencySymbol } from '../../utils'

// initial: { sku?, supplier?, unitCost?, altId? } pre-fills from a table row or supplier suggestion.
// editing: an existing Draft PO to change. Saving never touches stock; stock only moves when an Approved PO is received.
export default function PurchaseOrderModal({ initial = {}, editing = null, onClose }) {
  const { inventory, supplierStats, createPO, updatePO, checkPO } = useApp()
  const base = (sku) => {
    const i = inventory.find((x) => x.sku === sku) || inventory[0]
    return { sku: i?.sku || '', supplier: i?.supplier || '', unitCost: i?.unitCost ?? 0, qty: i ? Math.max(Math.ceil(i.reorder * 2 - i.stock - (i.incoming || 0)), 1) : 1 }
  }
  const [f, setF] = useState(() => editing
    ? { sku: editing.sku, supplier: editing.supplier, unitCost: editing.unitCost, qty: editing.qty, due: editing.due, remarks: editing.remarks || '', altId: editing.altId }
    : { ...base(initial.sku), due: addDays(7), altId: null, remarks: '', ...initial, ...(initial.sku ? { qty: base(initial.sku).qty } : {}) })
  const [tried, setTried] = useState(false)
  const busy = useRef(false)
  const errors = checkPO(f, editing)
  const e = (k) => (tried ? errors[k] : undefined)
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.value })
  const submit = (send) => {
    if (busy.current) return
    setTried(true)
    if (Object.keys(errors).length) return
    busy.current = true
    const r = editing ? updatePO(editing.po, f, send) : createPO(f, send)
    if (r.ok) onClose(); else { busy.current = false; setTried(true) }
  }
  return (
    <Modal title={editing ? `Edit ${editing.po}` : 'Create Purchase Order'} onClose={onClose}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn onClick={() => submit(false)}>Save as draft</Btn><Btn variant="primary" onClick={() => submit(true)}>Submit for approval</Btn></>}>
      <SelectField label="Item" value={f.sku} error={e('sku')} onChange={(ev) => setF({ ...f, ...base(ev.target.value), altId: null })} options={inventory.map((i) => ({ value: i.sku, label: `${i.item} (${i.sku}) · ${i.status}` }))} />
      <Field label="Supplier" list="po-suppliers" value={f.supplier} error={e('supplier')} onChange={set('supplier')} />
      <datalist id="po-suppliers">{supplierStats.map((s) => <option key={s.name} value={s.name} />)}</datalist>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Quantity" type="number" min="1" step="1" value={f.qty} error={e('qty')} onChange={set('qty')} />
        <Field label={`Unit cost (${currencySymbol()})`} type="number" min="0" step="0.01" value={f.unitCost} error={e('unitCost')} onChange={set('unitCost')} />
      </div>
      <Field label="Expected delivery" type="date" value={f.due} error={e('due')} onChange={set('due')} />
      <Field label="Remarks (optional)" value={f.remarks} error={e('remarks')} onChange={set('remarks')} />
      {e('form') && <p role="alert" className="text-sm text-rose-600">{errors.form}</p>}
      <div className="flex justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"><span className="text-slate-500">Order total</span><b>{money(Number(f.qty) * Number(f.unitCost) || 0)}</b></div>
      <p className="text-xs text-slate-400">Draft and pending orders do not change stock. Stock is added once, when an approved order is marked received.</p>
    </Modal>
  )
}
