import { useState } from 'react'
import { Sparkles, AlertTriangle, Lightbulb, TrendingUp, CheckCircle2 } from 'lucide-react'
import { PageHeader, Card, Badge, Btn, Tabs } from '../components/ui'
import { useApp } from '../AppContext'

const icons = { Alert: AlertTriangle, Opportunity: TrendingUp, Recommendation: Lightbulb, Insight: Sparkles }
const tones = { Alert: 'red', Opportunity: 'green', Recommendation: 'violet', Insight: 'blue' }
const agentTabs = ['All', 'SupplyGuard', 'RevenueRecover', 'FieldForce'].map((v) => ({ value: v, label: v === 'All' ? 'All agents' : v }))
const prioTabs = ['All', 'High', 'Medium', 'Low'].map((v) => ({ value: v, label: v === 'All' ? 'All priorities' : v }))

export default function AIInsights() {
  const { insights, applyInsight, dismissInsight } = useApp()
  const [agent, setAgent] = useState('All')
  const [prio, setPrio] = useState('All')
  const shown = insights.filter((i) => i.status !== 'dismissed' && (agent === 'All' || i.agent.startsWith(agent)) && (prio === 'All' || i.priority === prio))
  return (
    <>
      <PageHeader title="AI Insights" subtitle="Sample recommendations, alerts and insights across all agents" />
      <div className="space-y-3"><Tabs tabs={agentTabs} value={agent} onChange={setAgent} /><Tabs tabs={prioTabs} value={prio} onChange={setPrio} /></div>
      {shown.length === 0 && <Card><p className="text-sm text-slate-500 text-center py-8">No insights match these filters.</p></Card>}
      <div className="grid md:grid-cols-2 gap-4">
        {shown.map((i) => {
          const Icon = icons[i.type]
          const done = i.status === 'applied'
          return (
            <Card key={i.id}>
              <div className="flex gap-4">
                <div className="p-2.5 h-fit rounded-xl bg-slate-50 text-violet-600"><Icon size={20} /></div>
                <div className="flex-1">
                  <div className="flex flex-wrap gap-2 mb-2">
                    <Badge tone={tones[i.type]}>{i.type}</Badge><Badge tone="gray">{i.agent}</Badge>
                    <Badge tone={i.priority === 'High' ? 'red' : i.priority === 'Medium' ? 'amber' : 'gray'}>{i.priority}</Badge>
                  </div>
                  <h3 className="font-semibold text-slate-900">{i.title}</h3>
                  <p className="text-sm text-slate-500 mt-1">{i.body}</p>
                  <div className="flex gap-2 mt-4">
                    {done ? <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600"><CheckCircle2 size={16} />Action approved</span> : (
                      <><Btn variant="primary" onClick={() => applyInsight(i.id)}>Approve Action</Btn><Btn onClick={() => dismissInsight(i.id)}>Dismiss</Btn></>
                    )}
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
