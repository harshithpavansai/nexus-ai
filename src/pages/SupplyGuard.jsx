import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Package, AlertTriangle, Clock, Truck, Plus } from 'lucide-react'
import { PageHeader, StatCard, Card, BarCard, DataTable, Badge, Btn, statusTone, ProgressBar, FocusBanner, HIGHLIGHT } from '../components/ui'
import PurchaseOrderModal from '../components/modals/PurchaseOrderModal'
import { useApp } from '../AppContext'
import { suppliers, risks } from '../data/seed'
import { money } from '../utils'

const badge = (v) => <Badge tone={statusTone(v)}>{v}</Badge>

export default function SupplyGuard() {
  const a = useApp()
  const focus = useSearchParams()[0].get('focus')
  const [po, setPo] = useState(null) // null = closed, object = prefill
  const top = a.priority.supply
  const byCat = Object.entries(a.inventory.reduce((m, i) => ({ ...m, [i.category]: (m[i.category] || 0) + (i.stock * i.unitCost) / 1000 }), {}))
    .map(([name, value]) => ({ name, value: Math.round(value) }))

  return (
    <>
      <PageHeader title="SupplyGuard AI" subtitle="Supply chain risk management">
        <Btn variant="primary" onClick={() => setPo({ sku: top?.sku })}><Plus size={16} />Create Purchase Order</Btn>
      </PageHeader>
      {focus && top && <FocusBanner text={`${top.item} has ${top.days} days of stock left (${top.stock} units, reorder level ${top.reorder}).`} />}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Package} label="Inventory Value" value={money(a.inventoryValue)} />
        <StatCard icon={AlertTriangle} label="Low Stock Alerts" value={a.lowItems.length} tone="amber" />
        <StatCard icon={Clock} label="Delayed Orders" value={a.lateOrders.length} tone="red" />
        <StatCard icon={Truck} label="Items Restocking" value={a.inventory.filter((i) => i.status === 'Restocking').length} tone="violet" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2"><BarCard title="Inventory Value by Category ($K)" data={byCat} /></div>
        <Card title="Supply Risk Analysis">
          <div className="space-y-4">
            {risks.map((r) => (
              <div key={r.name}><div className="flex justify-between text-sm mb-1.5"><span>{r.name}</span><span className="font-medium">{r.value}%</span></div><ProgressBar value={r.value} tone={r.tone} /></div>
            ))}
          </div>
        </Card>
      </div>
      <DataTable title="Inventory & Low Stock Alerts" rows={a.inventory} filterKey="status" filterOptions={['In Stock', 'Low Stock', 'Critical', 'Restocking']}
        rowClass={(r) => (focus && top && r.sku === top.sku ? HIGHLIGHT : '')}
        columns={[
          { key: 'sku', label: 'SKU' }, { key: 'item', label: 'Item' }, { key: 'supplier', label: 'Supplier' },
          { key: 'stock', label: 'In stock', render: (v) => v.toLocaleString() }, { key: 'reorder', label: 'Reorder level', render: (v) => v.toLocaleString() },
          { key: 'days', label: 'Days left' }, { key: 'status', label: 'Status', render: badge },
          { key: 'act', label: '', render: (_, r) => <Btn variant={r.status === 'In Stock' ? 'ghost' : 'soft'} onClick={() => setPo({ sku: r.sku })}>Reorder</Btn> },
        ]} />
      <DataTable title="Purchase Orders & Delayed Orders" rows={a.orders} filterKey="status" filterOptions={['Delayed', 'Critical', 'On track', 'Received']}
        columns={[
          { key: 'po', label: 'PO' }, { key: 'supplier', label: 'Supplier' }, { key: 'item', label: 'Item' },
          { key: 'qty', label: 'Qty', render: (v) => v.toLocaleString() }, { key: 'due', label: 'Due' }, { key: 'delay', label: 'Delay' },
          { key: 'status', label: 'Status', render: badge },
          { key: 'act', label: '', render: (_, r) => (r.status === 'Received' ? null : <Btn onClick={() => a.receiveOrder(r.po)}>Mark received</Btn>) },
        ]} />
      <DataTable title="Supplier Performance" rows={suppliers} filterKey="category" columns={[
        { key: 'name', label: 'Supplier' }, { key: 'category', label: 'Category' },
        { key: 'onTime', label: 'On-time', render: (v) => `${v}%` }, { key: 'quality', label: 'Quality', render: (v) => `${v}%` },
        { key: 'status', label: 'Status', render: badge }]} />
      <Card title="Alternative Supplier Suggestions">
        <div className="grid md:grid-cols-3 gap-4">
          {a.alternatives.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-100 p-4">
              <div className="flex justify-between items-start"><p className="font-medium">{s.name}</p><Badge tone="violet">{s.match}% match</Badge></div>
              <p className="text-sm text-slate-500 mt-1">For {s.for}</p>
              <div className="flex gap-4 mt-3 text-sm"><span>Price <b>{s.price}</b></span><span>Lead time <b>{s.lead}</b></span></div>
              <Btn variant={s.accepted ? 'ghost' : 'primary'} disabled={s.accepted} className="mt-3 w-full" onClick={() => setPo({ sku: s.sku, supplier: s.name, unitCost: s.unitCost, altId: s.id })}>
                {s.accepted ? 'Order placed' : 'Accept & reorder'}
              </Btn>
            </div>
          ))}
        </div>
      </Card>
      {po && <PurchaseOrderModal initial={po} onClose={() => setPo(null)} />}
    </>
  )
}
