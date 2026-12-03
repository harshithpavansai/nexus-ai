import { useRef, useState } from 'react'
import Modal, { Field } from '../Modal'
import { Btn } from '../ui'
import { useApp } from '../../AppContext'
import { today } from '../../utils'

// Receiving is the only step that increases stock. Rejected units (quality) are excluded and feed supplier quality analytics.
export default function ReceivePOModal({ po, onClose }) {
  const { receivePO } = useApp()
  const [f, setF] = useState({ receivedAt: today(), rejected: '0', remarks: '' })
  const [errors, setErrors] = useState({})
  const busy = useRef(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const add = Math.max(0, po.qty - (Number(f.rejected) || 0))
  const submit = () => {
    if (busy.current) return
    busy.current = true
    const r = receivePO(po.po, f)
    if (r.ok) return onClose()
    busy.current = false
    setErrors(r.errors || {})
    if (!r.errors) onClose() // order was already handled (toast explains)
  }
  return (
    <Modal title={`Receive ${po.po}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" onClick={submit}>Confirm receipt</Btn></>}>
      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm space-y-1">
        <div className="flex justify-between"><span className="text-slate-500">Item</span><b>{po.item}</b></div>
        <div className="flex justify-between"><span className="text-slate-500">Supplier</span><b>{po.supplier}</b></div>
        <div className="flex justify-between"><span className="text-slate-500">Ordered quantity</span><b>{po.qty.toLocaleString()}</b></div>
      </div>
      <Field label="Date received" type="date" value={f.receivedAt} error={errors.receivedAt} onChange={set('receivedAt')} />
      <Field label="Rejected / damaged units" type="number" min="0" step="1" value={f.rejected} error={errors.rejected} onChange={set('rejected')} hint="Optional. Rejected units are not added to stock." />
      <Field label="Remarks (optional)" value={f.remarks} onChange={set('remarks')} />
      <div className="flex justify-between rounded-xl bg-emerald-50 text-emerald-800 px-4 py-3 text-sm"><span>Units added to stock</span><b>+{add.toLocaleString()}</b></div>
    </Modal>
  )
}
