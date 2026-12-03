import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DollarSign, AlertCircle, Hourglass, CalendarX, Plus } from 'lucide-react'
import { PageHeader, StatCard, Card, BarCard, DataTable, Badge, Btn, Tabs, statusTone, ProgressBar, ActivityList, FocusBanner, HIGHLIGHT } from '../components/ui'
import AddRecordModal from '../components/modals/AddRecordModal'
import { useApp } from '../AppContext'
import { money, timeAgo, fmtText, currencySymbol } from '../utils'

const badge = (v) => <Badge tone={statusTone(v)}>{v}</Badge>

export default function RevenueRecover() {
  const a = useApp()
  const focus = useSearchParams()[0].get('focus')
  const [tab, setTab] = useState('all')
  const [adding, setAdding] = useState(false)
  const top = a.priority.revenue
  const unpaid = a.invoices.filter((i) => i.status !== 'Paid')
  const bucket = (lo, hi) => Math.round(unpaid.filter((i) => i.age >= lo && i.age <= hi).reduce((s, i) => s + i.amount, 0) / 1000)
  const aging = [{ name: '0-30', value: bucket(0, 30) }, { name: '31-60', value: bucket(31, 60) }, { name: '61-90', value: bucket(61, 90) }, { name: '90+', value: bucket(91, 9999) }]
  const opps = [
    ...a.invoices.filter((i) => i.status === 'Overdue').map((i) => ({ name: `${i.id} · ${i.customer}`, type: 'Unpaid invoice', value: i.amount, chance: Math.max(30, 92 - i.age) })),
    ...a.abandoned.map((b) => ({ name: `${b.customer} · ${b.service}`, type: 'Abandoned booking', value: b.value, chance: 48 })),
  ].sort((x, y) => y.value - x.value).slice(0, 4)

  const count = (s) => a.invoices.filter((i) => i.status === s).length
  const tabs = [
    { value: 'all', label: 'All invoices', count: a.invoices.length }, { value: 'Overdue', label: 'Overdue', count: count('Overdue') },
    { value: 'Pending', label: 'Pending', count: count('Pending') }, { value: 'Paid', label: 'Paid', count: count('Paid') },
    { value: 'bookings', label: 'Abandoned Bookings', count: a.abandoned.length },
  ]
  const invoiceCols = [
    { key: 'id', label: 'Invoice' }, { key: 'customer', label: 'Customer' }, { key: 'amount', label: 'Amount', render: money }, { key: 'due', label: 'Due date' },
    { key: 'age', label: 'Overdue', render: (v, r) => (r.status === 'Overdue' ? `${v} days` : '—') }, { key: 'status', label: 'Status', render: badge },
    { key: 'act', label: '', render: (_, r) => r.status === 'Paid' ? null : (
      <div className="flex gap-2"><Btn onClick={() => a.sendReminder('invoice', r.id)}>Send reminder</Btn><Btn variant="soft" onClick={() => a.markPaid(r.id)}>Mark as paid</Btn></div>) },
  ]
  const bookingCols = [
    { key: 'customer', label: 'Customer' }, { key: 'service', label: 'Service' }, { key: 'value', label: 'Value', render: money }, { key: 'dropped', label: 'Dropped at' },
    { key: 't', label: 'When', render: timeAgo }, { key: 'status', label: 'Status', render: badge },
    { key: 'act', label: '', render: (_, r) => r.status !== 'Abandoned' ? null : (
      <div className="flex gap-2"><Btn onClick={() => a.sendReminder('booking', r.id)}>Send reminder</Btn><Btn variant="soft" onClick={() => a.recoverBooking(r.id)}>Mark recovered</Btn></div>) },
  ]
  const rows = tab === 'bookings' ? a.bookings : tab === 'all' ? a.invoices : a.invoices.filter((i) => i.status === tab)

  return (
    <>
      <PageHeader title="RevenueRecover AI" subtitle="Find and recover revenue that is slipping away">
        <Btn variant="primary" onClick={() => setAdding(true)}><Plus size={16} />Add Invoice / Booking</Btn>
      </PageHeader>
      {focus && top && <FocusBanner text={`${top.id} from ${top.customer} is ${top.age} days overdue (${money(top.amount)}). Send a reminder or mark it as paid below.`} />}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={DollarSign} label="Total Outstanding" value={money(a.outstanding)} />
        <StatCard icon={AlertCircle} label="Overdue Invoices" value={money(a.overdue)} tone="red" />
        <StatCard icon={Hourglass} label="Pending Payments" value={money(a.pendingAmt)} tone="amber" />
        <StatCard icon={CalendarX} label="Abandoned Bookings" value={a.abandoned.length} tone="violet" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2"><BarCard title={`Outstanding by Invoice Age (days, ${currencySymbol()}K)`} data={aging} /></div>
        <Card title="Recovery Opportunities">
          <div className="space-y-4">
            {opps.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Nothing to recover right now.</p>}
            {opps.map((o) => (
              <div key={o.name}>
                <div className="flex justify-between text-sm"><span className="font-medium">{o.name}</span><span>{money(o.value)}</span></div>
                <p className="text-xs text-slate-500 mb-1.5">{o.type} · {o.chance}% recovery chance</p><ProgressBar value={o.chance} tone="violet" />
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <DataTable key={tab} title={tabs.find((t) => t.value === tab).label} rows={rows} columns={tab === 'bookings' ? bookingCols : invoiceCols}
        rowClass={(r) => (focus && top && r.id === top.id ? HIGHLIGHT : '')} />
      <Card title="Recent Customer Follow-ups"><ActivityList items={a.followUps.slice(0, 6).map((f) => ({ text: fmtText(f.text), time: timeAgo(f.t) }))} /></Card>
      {adding && <AddRecordModal onClose={() => setAdding(false)} />}
    </>
  )
}
