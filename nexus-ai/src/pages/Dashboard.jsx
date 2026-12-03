import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Package, FileText, Users, ShieldAlert, Truck, Receipt, Sparkles, ArrowRight } from 'lucide-react'
import { PageHeader, StatCard, Card, AreaCard, DonutCard, ActivityList, Badge, Tabs, Btn } from '../components/ui'
import { useApp } from '../AppContext'
import { PERIODS } from '../data/seed'
import { money, timeAgo, fmtText, currencySymbol } from '../utils'

export default function Dashboard() {
  const a = useApp()
  const [period, setPeriod] = useState('week')
  const P = PERIODS[period]
  const last = P.labels.length - 1
  const paidK = a.recovered / 1000
  const chart = P.labels.map((name, i) => ({
    name,
    recovered: +(P.recovered[i] + (i === last ? paidK : 0)).toFixed(1),
    outstanding: i === last ? +(a.outstanding / 1000).toFixed(1) : P.outstanding[i],
  }))
  const recoveredTotal = chart.reduce((x, c) => x + c.recovered, 0)
  const risk = [
    { name: 'Overdue', value: a.overdue }, { name: 'Pending', value: a.pendingAmt }, { name: 'Abandoned bookings', value: a.abandonedValue },
  ].filter((r) => r.value > 0)
  const pr = a.priority
  const agents = [
    { to: '/supplyguard', name: 'SupplyGuard AI', icon: Truck, color: 'bg-blue-50 text-blue-600', hint: pr.supply ? `${pr.supply.item}: ${pr.supply.days} days of stock left` : 'No urgent supply issues' },
    { to: '/revenue', name: 'RevenueRecover AI', icon: Receipt, color: 'bg-violet-50 text-violet-600', hint: pr.revenue ? `${pr.revenue.id} · ${money(pr.revenue.amount)} overdue` : 'No overdue invoices' },
    { to: '/fieldforce', name: 'FieldForce AI', icon: Users, color: 'bg-sky-50 text-sky-600', hint: pr.field ? `${pr.field.title} needs an assignee` : 'All jobs assigned' },
  ]
  const open = a.insights.filter((i) => i.status === 'new' || i.status === 'approved').sort((x, y) => ['High', 'Medium', 'Low'].indexOf(x.priority) - ['High', 'Medium', 'Low'].indexOf(y.priority)).slice(0, 3)

  return (
    <>
      <PageHeader title="Overview" subtitle={`Welcome back, ${a.profile.name.split(' ')[0]}. Here is how ${a.business.name} is doing.`}>
        <Tabs value={period} onChange={setPeriod} tabs={Object.entries(PERIODS).map(([value, p]) => ({ value, label: p.label }))} />
      </PageHeader>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Package} label="Total Inventory Value" value={money(a.inventoryValue)} delta={P.delta.inv} deltaLabel={P.compare} />
        <StatCard icon={FileText} label="Pending Invoices" value={money(a.outstanding)} delta={P.delta.pend} deltaLabel={P.compare} tone="violet" />
        <StatCard icon={Users} label="Active Employees" value={`${a.activeEmployees} / ${a.employees.length}`} delta={P.delta.emp} deltaLabel={P.compare} tone="green" />
        <StatCard icon={ShieldAlert} label="Supplier Risk Alerts" value={a.riskAlerts} delta={P.delta.risk} deltaLabel={P.compare} tone="red" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <AreaCard title={`Revenue Recovery Overview (${currencySymbol()}K)`} data={chart} keys={['recovered', 'outstanding']}
            action={<span className="text-sm text-slate-500">Recovered: <b className="text-slate-900">{currencySymbol()}{recoveredTotal.toFixed(1)}K</b></span>} />
        </div>
        <DonutCard title="Revenue at Risk" data={risk} height={230} />
      </div>
      <div>
        <h2 className="font-semibold text-slate-900 mb-3">AI Agents</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {agents.map(({ to, name, icon: Icon, color, hint }) => (
            <Link key={to} to={`${to}?focus=1`} className="group bg-white rounded-2xl shadow-card border border-slate-100 p-5 hover:border-blue-200 transition-colors">
              <div className={`inline-flex p-2.5 rounded-xl ${color}`}><Icon size={20} /></div>
              <h3 className="font-semibold mt-3">{name}</h3>
              <p className="text-sm text-slate-500 mt-1"><span className="text-violet-600 font-medium">Top priority:</span> {hint}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-blue-600">Open &amp; review <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" /></span>
            </Link>
          ))}
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Recent Activities"><ActivityList items={a.activities.slice(0, 6).map((x) => ({ text: fmtText(x.text), time: `${x.agent} · ${timeAgo(x.t)}` }))} /></Card>
        <Card title="AI Business Insights" action={<Link to="/insights" className="text-sm text-blue-600 font-medium">View all</Link>}>
          <div className="space-y-3">
            {open.length === 0 && <p className="text-sm text-slate-500 py-6 text-center">No open insights. Nice work!</p>}
            {open.map((i) => (
              <div key={i.id} className="p-3 rounded-xl bg-slate-50">
                <div className="flex gap-3">
                  <Sparkles size={18} className="text-violet-600 mt-0.5 shrink-0" />
                  <div className="flex-1"><p className="text-sm font-medium text-slate-900">{fmtText(i.title)}</p><p className="text-xs text-slate-500 mt-0.5">{i.agent}</p></div>
                  <Badge tone={i.priority === 'High' ? 'red' : 'amber'}>{i.priority}</Badge>
                </div>
                <div className="flex gap-2 mt-3 pl-8">
                  <Btn variant="primary" className="!py-1" onClick={() => a.applyInsight(i.id)}>Apply Recommendation</Btn>
                  <Btn className="!py-1" onClick={() => a.dismissInsight(i.id)}>Dismiss</Btn>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}
