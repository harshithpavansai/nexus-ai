import { useState } from 'react'
import Modal, { Field, SelectField } from '../Modal'
import { Btn } from '../ui'
import { useApp } from '../../AppContext'
import { addDays, money } from '../../utils'

// initial: { sku?, supplier?, unitCost?, altId? }, used to pre-fill from a table row or a supplier suggestion
export default function PurchaseOrderModal({ initial = {}, onClose }) {
  const { inventory, createPO } = useApp()
  const base = (sku) => {
    const i = inventory.find((x) => x.sku === sku) || inventory[0]
    return { sku: i.sku, supplier: i.supplier, unitCost: i.unitCost, qty: Math.max(i.reorder * 2 - i.stock, 1) }
  }
  const [f, setF] = useState(() => ({ ...base(initial.sku), due: addDays(7), altId: null, ...initial, ...(initial.sku ? { qty: base(initial.sku).qty } : {}) }))
  const item = inventory.find((i) => i.sku === f.sku)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const valid = f.supplier.trim() && Number(f.qty) > 0 && Number(f.unitCost) >= 0
  const submit = () => { createPO({ ...f, item: item.item }); onClose() }
  return (
    <Modal title="Create Purchase Order" onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!valid} onClick={submit}>Submit order</Btn></>}>
      <SelectField label="Item" value={f.sku} onChange={(e) => setF({ ...f, ...base(e.target.value), altId: null })} options={inventory.map((i) => ({ value: i.sku, label: `${i.item} (${i.sku}) · ${i.status}` }))} />
      <Field label="Supplier" value={f.supplier} onChange={set('supplier')} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Quantity" type="number" min="1" value={f.qty} onChange={set('qty')} />
        <Field label="Unit cost ($)" type="number" min="0" step="0.01" value={f.unitCost} onChange={set('unitCost')} />
      </div>
      <Field label="Expected delivery" type="date" value={f.due} onChange={set('due')} />
      <div className="flex justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"><span className="text-slate-500">Order total</span><b>{money(Number(f.qty) * Number(f.unitCost) || 0)}</b></div>
    </Modal>
  )
}
