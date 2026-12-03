import { useState } from 'react'
import { Plus, Eye, Pencil, Trash2, Send, Check, PackageCheck, X, Undo2 } from 'lucide-react'
import { Card, Table, Badge, Btn, SearchBox, Tabs, statusTone } from '../../components/ui'
import Modal from '../../components/Modal'
import PurchaseOrderModal from '../../components/modals/PurchaseOrderModal'
import ReceivePOModal from '../../components/modals/ReceivePOModal'
import { useApp } from '../../AppContext'
import { PO_STATUSES } from '../../supplyLogic'
import { money, fmtDay, fmtStamp } from '../../utils'

export const StatusBadge = ({ o }) => (
  <span className="inline-flex items-center gap-1.5">
    <Badge tone={statusTone(o.status)}>{o.status}</Badge>
    {o.status === 'Approved' && o.late > 0 && <Badge tone={o.health === 'Critical' ? 'red' : 'amber'}>{o.late}d late</Badge>}
  </span>
)

function PODetail({ po, onClose }) {
  const rows = [['Supplier', po.supplier], ['Item', `${po.item} (${po.sku})`], ['Quantity', po.qty.toLocaleString()], ['Unit cost', money(po.unitCost)], ['Order total', money(po.total)], ['Order date', fmtDay(po.orderDate)], ['Expected', fmtDay(po.due)], ['Received', po.receivedAt ? fmtDay(po.receivedAt) : '—'], ['Rejected units', po.rejected || 0], ['Source', po.source === 'AI' ? 'AI recommendation' : 'Manual']]
  return (
    <Modal title={`${po.po} · ${po.status}`} onClose={onClose} footer={<Btn onClick={onClose}>Close</Btn>}>
      <div className="grid grid-cols-2 gap-3 text-sm">{rows.map(([k, v]) => <div key={k}><p className="text-xs text-slate-500">{k}</p><p className="font-medium">{v}</p></div>)}</div>
      {po.remarks && <p className="text-sm text-slate-600 rounded-xl bg-slate-50 px-3 py-2">{po.remarks}</p>}
      <div>
        <p className="text-sm font-medium mb-2">Timeline</p>
        <ul className="space-y-2">
          {po.timeline.map((t, i) => (
            <li key={i} className="flex gap-3 text-sm"><span className="mt-1.5 h-2 w-2 rounded-full bg-violet-500 shrink-0" /><div><b>{t.status}</b>{t.note ? <span className="text-slate-500"> · {t.note}</span> : null}<p className="text-xs text-slate-400">{fmtStamp(t.t)}</p></div></li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}

export default function PurchaseOrders() {
  const a = useApp()
  const [tab, setTab] = useState('All')
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(null) // { type: 'form' | 'receive' | 'view', po? }
  const count = (s) => a.purchaseOrders.filter((o) => o.status === s).length
  const tabs = [{ value: 'All', label: 'All orders', count: a.purchaseOrders.length }, ...PO_STATUSES.map((s) => ({ value: s, label: s, count: count(s) }))]
  const rows = a.purchaseOrders.filter((o) => (tab === 'All' || o.status === tab) && (!q || [o.po, o.supplier, o.item, o.sku].join(' ').toLowerCase().includes(q.toLowerCase())))
  const cancel = (o) => { if (window.confirm(`Cancel ${o.po}? This cannot be undone.`)) a.setPOStatus(o.po, 'Cancelled') }
  const del = (o) => { if (window.confirm(`Delete ${o.po}?`)) a.deletePO(o.po) }
  const acts = (o) => (
    <div className="flex gap-1.5">
      {o.status === 'Draft' && <Btn variant="soft" onClick={() => a.setPOStatus(o.po, 'Pending')}><Send size={14} />Submit</Btn>}
      {o.status === 'Pending' && <Btn variant="soft" onClick={() => a.setPOStatus(o.po, 'Approved')}><Check size={14} />Approve</Btn>}
      {o.status === 'Approved' && <Btn variant="primary" onClick={() => setModal({ type: 'receive', po: o })}><PackageCheck size={14} />Receive</Btn>}
      {o.status === 'Draft' && <Btn aria-label={`Edit ${o.po}`} onClick={() => setModal({ type: 'form', po: o })}><Pencil size={14} />Edit</Btn>}
      {o.status === 'Pending' && <Btn aria-label={`Return ${o.po} to draft`} onClick={() => a.setPOStatus(o.po, 'Draft')}><Undo2 size={14} />Return</Btn>}
      <Btn aria-label={`View ${o.po}`} onClick={() => setModal({ type: 'view', po: o })}><Eye size={14} />View</Btn>
      {['Draft', 'Pending', 'Approved'].includes(o.status) && <Btn variant="danger" aria-label={`Cancel ${o.po}`} onClick={() => cancel(o)}><X size={14} />Cancel</Btn>}
      {['Draft', 'Cancelled'].includes(o.status) && <Btn variant="danger" aria-label={`Delete ${o.po}`} onClick={() => del(o)}><Trash2 size={14} /></Btn>}
    </div>
  )
  const live = (po) => a.purchaseOrders.find((o) => o.po === po.po) || po
  return (
    <>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <Card title="Purchase Orders" action={<div className="flex flex-wrap gap-2"><SearchBox value={q} onChange={setQ} placeholder="Search orders" /><Btn variant="primary" onClick={() => setModal({ type: 'form' })}><Plus size={16} />Create Purchase Order</Btn></div>}>
        <Table rows={rows} rowKey={(r) => r.po} empty="No purchase orders in this view" columns={[
          { key: 'po', label: 'PO', render: (v) => <span className="font-medium">{v}</span> }, { key: 'supplier', label: 'Supplier' }, { key: 'item', label: 'Item' },
          { key: 'qty', label: 'Qty', render: (v) => v.toLocaleString() }, { key: 'unitCost', label: 'Unit cost', render: money }, { key: 'total', label: 'Total', render: money },
          { key: 'orderDate', label: 'Ordered', render: fmtDay }, { key: 'due', label: 'Due', render: fmtDay },
          { key: 'status', label: 'Status', render: (_, o) => <StatusBadge o={o} /> },
          { key: 'act', label: '', render: (_, o) => acts(o) },
        ]} />
      </Card>
      {modal?.type === 'form' && <PurchaseOrderModal editing={modal.po || null} onClose={() => setModal(null)} />}
      {modal?.type === 'receive' && <ReceivePOModal po={live(modal.po)} onClose={() => setModal(null)} />}
      {modal?.type === 'view' && <PODetail po={live(modal.po)} onClose={() => setModal(null)} />}
    </>
  )
}
