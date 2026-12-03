import { useState } from 'react'
import Modal, { Field, SelectField } from '../Modal'
import { Btn, Tabs } from '../ui'
import { useApp } from '../../AppContext'
import { addDays, currencySymbol } from '../../utils'

export default function AddRecordModal({ onClose }) {
  const { addInvoice, addBooking } = useApp()
  const [type, setType] = useState('invoice')
  const [inv, setInv] = useState({ customer: '', amount: '', due: addDays(14) })
  const [bk, setBk] = useState({ customer: '', service: '', value: '', dropped: 'Payment' })
  const valid = type === 'invoice' ? inv.customer.trim() && Number(inv.amount) > 0 && inv.due : bk.customer.trim() && bk.service.trim() && Number(bk.value) > 0
  const submit = () => { type === 'invoice' ? addInvoice(inv) : addBooking(bk); onClose() }
  const i = (k) => (e) => setInv({ ...inv, [k]: e.target.value })
  const b = (k) => (e) => setBk({ ...bk, [k]: e.target.value })
  return (
    <Modal title="Add Invoice / Booking" onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!valid} onClick={submit}>{type === 'invoice' ? 'Create invoice' : 'Add booking'}</Btn></>}>
      <Tabs value={type} onChange={setType} tabs={[{ value: 'invoice', label: 'Invoice' }, { value: 'booking', label: 'Abandoned booking' }]} />
      {type === 'invoice' ? (
        <>
          <Field label="Customer" value={inv.customer} onChange={i('customer')} placeholder="e.g. Northwind Traders" />
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Amount (${currencySymbol()})`} type="number" min="0" value={inv.amount} onChange={i('amount')} />
            <Field label="Due date" type="date" value={inv.due} onChange={i('due')} />
          </div>
          <p className="text-xs text-slate-500">Invoices with a past due date are added as Overdue.</p>
        </>
      ) : (
        <>
          <Field label="Customer" value={bk.customer} onChange={b('customer')} />
          <Field label="Service" value={bk.service} onChange={b('service')} placeholder="e.g. AC Installation" />
          <div className="grid grid-cols-2 gap-4">
            <Field label={`Booking value (${currencySymbol()})`} type="number" min="0" value={bk.value} onChange={b('value')} />
            <SelectField label="Dropped at" value={bk.dropped} onChange={b('dropped')} options={['Date selection', 'Step 3 of 4', 'Payment']} />
          </div>
        </>
      )}
    </Modal>
  )
}
