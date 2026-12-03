import { useState } from 'react'
import Modal, { SelectField } from '../Modal'
import { Btn, ProgressBar } from '../ui'
import { useApp } from '../../AppContext'

export default function AssignJobModal({ initialJobId, onClose }) {
  const { jobs, rankFor, assignJob } = useApp()
  const pending = jobs.filter((j) => j.status === 'Pending')
  const [jobId, setJobId] = useState(initialJobId || pending[0]?.id || '')
  const job = pending.find((j) => j.id === jobId)
  const ranked = job ? rankFor(job) : []
  const [empId, setEmpId] = useState(ranked[0]?.emp.id || '')
  const pickJob = (id) => { setJobId(id); setEmpId(rankFor(pending.find((j) => j.id === id))[0]?.emp.id || '') }
  const sel = ranked.find((r) => r.emp.id === empId)?.emp
  const submit = () => { assignJob(jobId, empId); onClose() }
  return (
    <Modal title="Assign Job" onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!job || !empId} onClick={submit}>Assign job</Btn></>}>
      {!pending.length ? <p className="text-sm text-slate-600">There are no pending jobs to assign.</p> : (
        <>
          <SelectField label="Pending job" value={jobId} onChange={(e) => pickJob(e.target.value)} options={pending.map((j) => ({ value: j.id, label: `${j.title} · ${j.skill} · ${j.location}` }))} />
          {ranked.length === 0 ? <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">No employees are available right now. Complete a job or bring someone back on duty.</p> : (
            <>
              <SelectField label="Available employee (best match first)" value={empId} onChange={(e) => setEmpId(e.target.value)}
                options={ranked.map((r) => ({ value: r.emp.id, label: `${r.emp.name} · ${r.emp.skill} · ${r.emp.location} · ${r.score}% match` }))} />
              {sel && (
                <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-slate-500">Workload after assignment</span><b>{sel.util}% → {Math.min(100, sel.util + job.load)}%</b></div>
                  <ProgressBar value={Math.min(100, sel.util + job.load)} tone="violet" />
                </div>
              )}
            </>
          )}
        </>
      )}
    </Modal>
  )
}
