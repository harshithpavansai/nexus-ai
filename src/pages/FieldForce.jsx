import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Users, UserCheck, Briefcase, ClipboardList, Plus } from 'lucide-react'
import { PageHeader, StatCard, Card, DonutCard, DataTable, Badge, Btn, statusTone, ProgressBar, FocusBanner } from '../components/ui'
import AssignJobModal from '../components/modals/AssignJobModal'
import { useApp } from '../AppContext'

const badge = (v) => <Badge tone={statusTone(v)}>{v}</Badge>

export default function FieldForce() {
  const a = useApp()
  const focus = useSearchParams()[0].get('focus')
  const [assign, setAssign] = useState(null) // null = closed, '' = open with default job, id = open with that job
  const pending = a.jobs.filter((j) => j.status === 'Pending')
  const top = a.priority.field
  const empName = (id) => a.employees.find((e) => e.id === id)?.name || '—'
  const jobStatus = ['In progress', 'Pending', 'Completed'].map((name) => ({ name, value: a.jobs.filter((j) => j.status === name).length })).filter((x) => x.value)
  const assigned = a.jobs.filter((j) => j.employee).map((j) => ({ ...j, who: empName(j.employee) }))

  return (
    <>
      <PageHeader title="FieldForce AI" subtitle="Workforce coordination and job assignment">
        <Btn variant="primary" onClick={() => setAssign(top?.id || '')}><Plus size={16} />Assign Job</Btn>
      </PageHeader>
      {focus && top && <FocusBanner text={`${top.title} (${top.skill}, ${top.location}) is waiting for an assignee. Use Assign below.`} />}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Employees" value={a.employees.length} />
        <StatCard icon={UserCheck} label="Available Employees" value={a.available} tone="green" />
        <StatCard icon={Briefcase} label="Active Jobs" value={a.activeJobs} tone="violet" />
        <StatCard icon={ClipboardList} label="Pending Assignments" value={a.pendingJobs} tone="amber" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2"><Card title="Employee Workload Overview">
          <div className="space-y-4">
            {a.employees.filter((e) => e.status !== 'Off Duty').map((e) => (
              <div key={e.id} className="flex items-center gap-4">
                <span className="w-28 text-sm truncate">{e.name}</span>
                <div className="flex-1"><ProgressBar value={e.util} tone={e.util > 85 ? 'red' : e.util > 60 ? 'blue' : 'violet'} /></div>
                <span className="w-28 text-right text-xs text-slate-500">{e.active} active · {e.util}%</span>
              </div>
            ))}
          </div>
        </Card></div>
        <DonutCard title="Job Progress" data={jobStatus} height={210} />
      </div>
      <Card title="Pending Assignments · AI Recommendations">
        {pending.length === 0 ? <p className="text-sm text-slate-500 py-4 text-center">All jobs are assigned.</p> : (
          <div className="grid md:grid-cols-3 gap-4">
            {pending.map((j) => {
              const best = a.rankFor(j)[0]
              return (
                <div key={j.id} className={`rounded-xl border p-4 ${focus && top?.id === j.id ? 'border-violet-300 bg-violet-50' : 'border-slate-100'}`}>
                  <p className="font-medium">{j.title}</p><p className="text-xs text-slate-500 mt-1">{j.skill} · {j.location}</p>
                  <div className="flex items-center justify-between mt-3 gap-2">
                    <span className="text-sm">{best ? <>Recommended: <b>{best.emp.name}</b></> : 'No one available'}</span>
                    {best && <Badge tone="violet">{best.score}%</Badge>}
                  </div>
                  <Btn variant="soft" className="mt-3 w-full" onClick={() => setAssign(j.id)}>Assign</Btn>
                </div>
              )
            })}
          </div>
        )}
      </Card>
      <DataTable title="Recent Job Assignments" rows={assigned} filterKey="status" filterOptions={['In progress', 'Completed']} columns={[
        { key: 'title', label: 'Job' }, { key: 'who', label: 'Employee' }, { key: 'location', label: 'Location' }, { key: 'load', label: 'Load', render: (v) => `${v}%` },
        { key: 'status', label: 'Status', render: badge },
        { key: 'act', label: '', render: (_, r) => (r.status === 'In progress' ? <Btn variant="soft" onClick={() => a.completeJob(r.id)}>Mark completed</Btn> : null) },
      ]} />
      <DataTable title="Employees" rows={a.employees} filterKey="status" filterOptions={['Available', 'On Job', 'Off Duty']} columns={[
        { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'skill', label: 'Skill' }, { key: 'location', label: 'Location' },
        { key: 'util', label: 'Workload', render: (v) => `${v}%` }, { key: 'status', label: 'Status', render: badge },
        { key: 'act', label: '', render: (_, r) => (r.status === 'On Job' ? null : <Btn onClick={() => a.toggleOffDuty(r.id)}>{r.status === 'Off Duty' ? 'Return to duty' : 'Set off duty'}</Btn>) },
      ]} />
      {assign !== null && <AssignJobModal initialJobId={assign} onClose={() => setAssign(null)} />}
    </>
  )
}
