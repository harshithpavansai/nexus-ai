import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, AlertTriangle, Lightbulb, TrendingUp, CheckCircle2, Wand2, Undo2 } from 'lucide-react'
import { PageHeader, Card, Badge, Btn, Tabs } from '../components/ui'
import { useApp } from '../AppContext'
import { fmtText } from '../utils'

const icons = { Alert: AlertTriangle, Opportunity: TrendingUp, Recommendation: Lightbulb, Insight: Sparkles }
const tones = { Alert: 'red', Opportunity: 'green', Recommendation: 'violet', Insight: 'blue' }
const agentTabs = ['All', 'SupplyGuard', 'RevenueRecover', 'FieldForce'].map((v) => ({ value: v, label: v === 'All' ? 'All agents' : v }))
const prioTabs = ['All', 'High', 'Medium', 'Low'].map((v) => ({ value: v, label: v === 'All' ? 'All priorities' : v }))
const GROUPS = { open: ['new', 'approved'], applied: ['applied'], dismissed: ['dismissed'], resolved: ['resolved'] }

export default function AIInsights() {
  const { insights, generateInsights, approveInsight, applyInsight, dismissInsight, restoreInsight } = useApp()
  const [agent, setAgent] = useState('All')
  const [prio, setPrio] = useState('All')
  const [view, setView] = useState('open')
  const n = (g) => insights.filter((i) => GROUPS[g].includes(i.status)).length
  const statusTabs = [{ value: 'open', label: 'Open', count: n('open') }, { value: 'applied', label: 'Applied', count: n('applied') }, { value: 'dismissed', label: 'Dismissed', count: n('dismissed') }, { value: 'resolved', label: 'Resolved', count: n('resolved') }]
  const shown = insights.filter((i) => GROUPS[view].includes(i.status) && (agent === 'All' || i.agent.startsWith(agent)) && (prio === 'All' || i.priority === prio))
  return (
    <>
      <PageHeader title="AI Insights" subtitle="Simulated recommendations and alerts built from your stock, orders and supplier data">
        <Btn variant="primary" onClick={generateInsights}><Wand2 size={16} />Generate SupplyGuard insights</Btn>
      </PageHeader>
      <div className="space-y-3"><Tabs tabs={statusTabs} value={view} onChange={setView} /><Tabs tabs={agentTabs} value={agent} onChange={setAgent} /><Tabs tabs={prioTabs} value={prio} onChange={setPrio} /></div>
      {shown.length === 0 && <Card><p className="text-sm text-slate-500 text-center py-8">No insights match these filters.</p></Card>}
      <div className="grid md:grid-cols-2 gap-4">
        {shown.map((i) => {
          const Icon = icons[i.type]
          return (
            <Card key={i.id}>
              <div className="flex gap-4">
                <div className="p-2.5 h-fit rounded-xl bg-slate-50 text-violet-600"><Icon size={20} /></div>
                <div className="flex-1">
                  <div className="flex flex-wrap gap-2 mb-2">
                    <Badge tone={tones[i.type]}>{i.type}</Badge><Badge tone="gray">{i.agent}</Badge>
                    <Badge tone={i.priority === 'High' ? 'red' : i.priority === 'Medium' ? 'amber' : 'gray'}>{i.priority}</Badge>
                    {i.status === 'approved' && <Badge tone="blue">Approved</Badge>}
                  </div>
                  <h3 className="font-semibold text-slate-900">{fmtText(i.title)}</h3>
                  <p className="text-sm text-slate-500 mt-1">{fmtText(i.body)}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    {i.status === 'new' && <Btn onClick={() => approveInsight(i.id)}>Approve</Btn>}
                    {['new', 'approved'].includes(i.status) && <><Btn variant="primary" onClick={() => applyInsight(i.id)}>Apply</Btn><Btn onClick={() => dismissInsight(i.id)}>Dismiss</Btn></>}
                    {i.status === 'applied' && <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600"><CheckCircle2 size={16} />Applied{i.result ? <span className="font-normal text-slate-500">· {i.result}</span> : null}</span>}
                    {i.status === 'applied' && i.action?.type === 'draftPO' && <Link to="/supplyguard?tab=orders" className="text-sm text-blue-600 font-medium">View purchase orders</Link>}
                    {i.status === 'dismissed' && <Btn onClick={() => restoreInsight(i.id)}><Undo2 size={14} />Restore</Btn>}
                    {i.status === 'resolved' && <span className="text-sm text-slate-500">No longer needed. The underlying issue was resolved.</span>}
                  </div>
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </>
  )
}
