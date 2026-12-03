import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Package, AlertTriangle, Clock, Truck, Plus } from 'lucide-react'
import { PageHeader, StatCard, Card, BarCard, DataTable, Badge, Btn, Tabs, statusTone, ProgressBar, FocusBanner, HIGHLIGHT } from '../components/ui'
import PurchaseOrderModal from '../components/modals/PurchaseOrderModal'
import ReceivePOModal from '../components/modals/ReceivePOModal'
import Godowns from './supply/Godowns'
import Inventory from './supply/Inventory'
import PurchaseOrders from './supply/PurchaseOrders'
import WeeklyUpdate from './supply/WeeklyUpdate'
import StockHistory from './supply/StockHistory'
import { useApp } from '../AppContext'
import { money, currencySymbol, fmtDay } from '../utils'

const badge = (v) => <Badge tone={statusTone(v)}>{v}</Badge>
const TABS = [
  { value: 'overview', label: 'Overview' }, { value: 'godowns', label: 'Godowns' }, { value: 'inventory', label: 'Inventory' },
  { value: 'orders', label: 'Purchase Orders' }, { value: 'weekly', label: 'Weekly Update' }, { value: 'history', label: 'Stock History' },
]

function Overview({ focus }) {
  const a = useApp()
  const [po, setPo] = useState(null) // null = closed, object = prefill
  const [recv, setRecv] = useState(null)
  const top = a.priority.supply
  const byCat = Object.entries(a.inventory.reduce((m, i) => ({ ...m, [i.category]: (m[i.category] || 0) + i.value / 1000 }), {}))
    .map(([name, value]) => ({ name, value: Math.round(value) }))
  const accepted = (alt) => alt.accepted || a.purchaseOrders.some((o) => o.altId === alt.id && o.status !== 'Cancelled')
  const open = a.purchaseOrders.filter((o) => o.status === 'Approved')
  const supRows = a.supplierStats.map((s) => ({ ...s, onTimeV: s.onTime === null ? '—' : `${s.onTime}%`, qualityV: s.quality === null ? '—' : `${s.quality}%` }))
  return (
    <>
      {focus && top && <FocusBanner text={`${top.item} has ${top.days} days of stock left (${top.stock} units, reorder level ${top.reorder}).`} />}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Package} label="Inventory Value" value={money(a.inventoryValue)} />
        <StatCard icon={AlertTriangle} label="Low Stock Alerts" value={a.lowItems.length} tone="amber" />
        <StatCard icon={Clock} label="Delayed Orders" value={a.lateOrders.length} tone="red" />
        <StatCard icon={Truck} label="Items Restocking" value={a.inventory.filter((i) => i.status === 'Restocking').length} tone="violet" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2"><BarCard title={`Inventory Value by Category (${currencySymbol()}K)`} data={byCat} /></div>
        <Card title="Supply Risk Analysis">
          <div className="space-y-4">
            {a.supplyRisks.map((r) => (
              <div key={r.name}><div className="flex justify-between text-sm mb-1.5"><span>{r.name}</span><span className="font-medium">{r.value}%</span></div><ProgressBar value={r.value} tone={r.tone} /><p className="text-xs text-slate-400 mt-1">{r.note}</p></div>
            ))}
            <p className="text-xs text-slate-400">Calculated from your purchase orders and inventory.</p>
          </div>
        </Card>
      </div>
      <DataTable title="Inventory & Low Stock Alerts" rows={a.inventory} filterKey="status" filterOptions={['In Stock', 'Low Stock', 'Critical', 'Restocking']}
        rowClass={(r) => (focus && top && r.sku === top.sku ? HIGHLIGHT : '')}
        columns={[
          { key: 'sku', label: 'SKU' }, { key: 'item', label: 'Item' }, { key: 'supplier', label: 'Supplier' },
          { key: 'stock', label: 'In stock', render: (v) => v.toLocaleString() }, { key: 'reorder', label: 'Reorder level', render: (v) => v.toLocaleString() },
          { key: 'days', label: 'Days left', render: (v) => (v >= 999 ? '—' : v) }, { key: 'status', label: 'Status', render: badge },
          { key: 'act', label: '', render: (_, r) => <Btn variant={r.status === 'In Stock' ? 'ghost' : 'soft'} onClick={() => setPo({ sku: r.sku })}>Reorder</Btn> },
        ]} />
      <DataTable title="Open Orders & Delayed Orders" rows={open} filterKey="health" filterOptions={['Delayed', 'Critical', 'On track']}
        columns={[
          { key: 'po', label: 'PO' }, { key: 'supplier', label: 'Supplier' }, { key: 'item', label: 'Item' },
          { key: 'qty', label: 'Qty', render: (v) => v.toLocaleString() }, { key: 'due', label: 'Due', render: fmtDay }, { key: 'delay', label: 'Delay' },
          { key: 'health', label: 'Status', render: badge },
          { key: 'act', label: '', render: (_, r) => <Btn onClick={() => setRecv(r)}>Mark received</Btn> },
        ]} />
      <DataTable title="Supplier Performance" rows={supRows} filterKey="category" columns={[
        { key: 'name', label: 'Supplier' }, { key: 'category', label: 'Category' }, { key: 'poCount', label: 'Orders' },
        { key: 'onTimeV', label: 'On-time' }, { key: 'qualityV', label: 'Quality' },
        { key: 'avgDelay', label: 'Avg delay', render: (v) => (v === null ? '—' : `${v} d`) },
        { key: 'spend', label: 'Received value', render: money }, { key: 'openValue', label: 'Open orders', render: money },
        { key: 'status', label: 'Status', render: badge }]} />
      <Card title="Alternative Supplier Suggestions">
        <div className="grid md:grid-cols-3 gap-4">
          {a.alternatives.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-100 p-4">
              <div className="flex justify-between items-start"><p className="font-medium">{s.name}</p><Badge tone="violet">{s.match}% match</Badge></div>
              <p className="text-sm text-slate-500 mt-1">For {s.for}</p>
              <div className="flex gap-4 mt-3 text-sm"><span>Price <b>{s.price}</b></span><span>Lead time <b>{s.lead}</b></span></div>
              <Btn variant={accepted(s) ? 'ghost' : 'primary'} disabled={accepted(s)} className="mt-3 w-full" onClick={() => setPo({ sku: s.sku, supplier: s.name, unitCost: s.unitCost, altId: s.id })}>
                {accepted(s) ? 'Order placed' : 'Accept & reorder'}
              </Btn>
            </div>
          ))}
        </div>
      </Card>
      {po && <PurchaseOrderModal initial={po} onClose={() => setPo(null)} />}
      {recv && <ReceivePOModal po={recv} onClose={() => setRecv(null)} />}
    </>
  )
}

export default function SupplyGuard() {
  const [params, setParams] = useSearchParams()
  const focus = params.get('focus')
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'overview'
  const [po, setPo] = useState(false)
  const top = useApp().priority.supply
  const go = (v) => setParams(v === 'overview' ? {} : { tab: v })
  return (
    <>
      <PageHeader title="SupplyGuard AI" subtitle="Supply chain risk management">
        <Btn variant="primary" onClick={() => setPo(true)}><Plus size={16} />Create Purchase Order</Btn>
      </PageHeader>
      <Tabs tabs={TABS} value={tab} onChange={go} />
      {tab === 'overview' && <Overview focus={focus} />}
      {tab === 'godowns' && <Godowns />}
      {tab === 'inventory' && <Inventory />}
      {tab === 'orders' && <PurchaseOrders />}
      {tab === 'weekly' && <WeeklyUpdate />}
      {tab === 'history' && <StockHistory />}
      {po && <PurchaseOrderModal initial={{ sku: top?.sku }} onClose={() => setPo(false)} />}
    </>
  )
}
