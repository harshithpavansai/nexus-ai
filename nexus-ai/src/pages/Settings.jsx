import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { PageHeader, Card, Btn } from '../components/ui'
import { Field, SelectField } from '../components/Modal'
import { useApp } from '../AppContext'
import { initials, CURRENCIES } from '../utils'
import { makeSeed } from '../data/seed'

const Toggle = ({ label, desc, on, onChange }) => (
  <div className="flex items-center justify-between py-3">
    <div><p className="text-sm font-medium">{label}</p><p className="text-xs text-slate-500">{desc}</p></div>
    <button onClick={() => onChange(!on)} className={`h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${on ? 'bg-blue-600' : 'bg-slate-300'}`}>
      <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></button>
  </div>
)

export default function Settings() {
  const app = useApp()
  const [profile, setProfile] = useState(app.profile)
  const [business, setBusiness] = useState(app.business)
  const [prefs, setPrefs] = useState(app.prefs)
  const p = (k) => (e) => setProfile({ ...profile, [k]: e.target.value })
  const b = (k) => (e) => setBusiness({ ...business, [k]: e.target.value })
  const dirty = JSON.stringify([profile, business, prefs]) !== JSON.stringify([app.profile, app.business, app.prefs])
  const cancel = () => { setProfile(app.profile); setBusiness(app.business); setPrefs(app.prefs) }
  const reset = () => {
    if (!window.confirm('Reset all demo data (inventory, invoices, jobs, settings) to its original state?')) return
    const seed = makeSeed()
    app.resetDemo(); setProfile(seed.profile); setBusiness(seed.business); setPrefs(seed.prefs)
  }
  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your profile and business configuration">
        <Btn variant="danger" onClick={reset}><RotateCcw size={15} />Reset Demo Data</Btn>
      </PageHeader>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Profile">
          <div className="flex items-center gap-4 mb-5">
            <div className="h-16 w-16 rounded-full bg-violet-600 grid place-items-center text-white text-xl font-semibold">{initials(profile.name) || '?'}</div>
            <p className="text-xs text-slate-500">Your initials update live in the sidebar once you save.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Full name" value={profile.name} onChange={p('name')} /><Field label="Job title" value={profile.role} onChange={p('role')} />
            <Field label="Email" type="email" value={profile.email} onChange={p('email')} /><Field label="Phone" value={profile.phone} onChange={p('phone')} />
          </div>
        </Card>
        <Card title="Business Configuration">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Business name" value={business.name} onChange={b('name')} /><Field label="Industry" value={business.industry} onChange={b('industry')} />
            <SelectField label="Currency" value={business.currency} onChange={b('currency')} options={CURRENCIES.some((c) => c.label === business.currency) ? CURRENCIES.map((c) => c.label) : [business.currency, ...CURRENCIES.map((c) => c.label)]} /><Field label="Time zone" value={business.timezone} onChange={b('timezone')} />
          </div>
        </Card>
        <Card title="Notifications" className="lg:col-span-2">
          <div className="divide-y divide-slate-100">
            <Toggle on={prefs.supply} onChange={(v) => setPrefs({ ...prefs, supply: v })} label="Supply risk alerts" desc="Create notifications for SupplyGuard events" />
            <Toggle on={prefs.invoice} onChange={(v) => setPrefs({ ...prefs, invoice: v })} label="Revenue alerts" desc="Create notifications for overdue invoices and abandoned bookings" />
            <Toggle on={prefs.workforce} onChange={(v) => setPrefs({ ...prefs, workforce: v })} label="Workforce updates" desc="Create notifications for FieldForce events" />
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <Btn disabled={!dirty} onClick={cancel}>Cancel</Btn>
            <Btn variant="primary" disabled={!dirty || !profile.name.trim()} onClick={() => app.saveSettings({ profile, business, prefs })}>Save changes</Btn>
          </div>
        </Card>
      </div>
    </>
  )
}
