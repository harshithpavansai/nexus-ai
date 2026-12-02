import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { makeSeed, OTHER_STOCK_VALUE } from './data/seed'
import { useToast } from './components/Toast'
import { uid, stockStatus, fmtDate, money } from './utils'

const KEY = 'nexus-ai-state-v2'
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const load = () => {
  try { const raw = localStorage.getItem(KEY); return raw ? { ...makeSeed(), ...JSON.parse(raw) } : makeSeed() } catch { return makeSeed() }
}
const AGENT_PREF = { 'SupplyGuard AI': 'supply', 'RevenueRecover AI': 'invoice', 'FieldForce AI': 'workforce' }

// Pure helper: add an activity entry (and optionally an unread notification) to a state object.
const log = (s, text, agent, alert = false) => {
  const t = new Date().toISOString()
  const notify = alert && s.prefs[AGENT_PREF[agent]] !== false
  return {
    ...s,
    activities: [{ id: uid('a'), text, agent, t }, ...s.activities].slice(0, 40),
    notifications: notify ? [{ id: uid('n'), text, t, read: false }, ...s.notifications].slice(0, 40) : s.notifications,
  }
}

export function AppProvider({ children }) {
  const toast = useToast()
  const [s, setS] = useState(load)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage unavailable */ } }, [s])

  // ---------- derived values (single source of truth for KPIs) ----------
  const d = useMemo(() => {
    const employees = s.employees.map((e) => {
      const active = s.jobs.filter((j) => j.employee === e.id && j.status === 'In progress')
      const util = e.off ? 0 : Math.min(100, e.base + active.reduce((a, j) => a + j.load, 0))
      return { ...e, util, active: active.length, status: e.off ? 'Off Duty' : active.length ? 'On Job' : 'Available' }
    })
    const sum = (l) => l.reduce((a, i) => a + i.amount, 0)
    const unpaid = s.invoices.filter((i) => i.status !== 'Paid')
    const overdueList = s.invoices.filter((i) => i.status === 'Overdue')
    const abandoned = s.bookings.filter((b) => b.status === 'Abandoned')
    const lowItems = s.inventory.filter((i) => i.status === 'Low Stock' || i.status === 'Critical')
    const lateOrders = s.orders.filter((o) => o.status === 'Delayed' || o.status === 'Critical')
    return {
      employees,
      inventoryValue: OTHER_STOCK_VALUE + s.inventory.reduce((a, i) => a + i.stock * i.unitCost, 0),
      overdue: sum(overdueList),
      pendingAmt: sum(s.invoices.filter((i) => i.status === 'Pending')),
      outstanding: sum(unpaid),
      abandoned,
      abandonedValue: abandoned.reduce((a, b) => a + b.value, 0),
      activeJobs: s.jobs.filter((j) => j.status === 'In progress').length,
      pendingJobs: s.jobs.filter((j) => j.status === 'Pending').length,
      available: employees.filter((e) => e.status === 'Available').length,
      activeEmployees: employees.filter((e) => e.status !== 'Off Duty').length,
      lowItems, lateOrders,
      riskAlerts: lowItems.length + lateOrders.length,
      unread: s.notifications.filter((n) => !n.read).length,
      priority: {
        supply: [...lowItems].sort((a, b) => a.days - b.days)[0] || null,
        revenue: [...overdueList].sort((a, b) => b.amount - a.amount)[0] || null,
        field: s.jobs.find((j) => j.status === 'Pending') || null,
      },
    }
  }, [s])

  // Rank available employees for a job: skill match + spare capacity + same location.
  const rankFor = (job) => d.employees.filter((e) => e.status === 'Available')
    .map((e) => ({ emp: e, score: Math.min(99, Math.round((e.skill === job.skill ? 60 : 20) + (100 - e.util) * 0.3 + (e.location === job.location ? 10 : 0))) }))
    .sort((a, b) => b.score - a.score)

  // ---------- SupplyGuard ----------
  const createPO = (f) => {
    const po = `PO-${2300 + s.orders.length}`
    const qty = Number(f.qty)
    setS((p) => log({
      ...p,
      orders: [{ po, supplier: f.supplier, sku: f.sku, item: f.item, qty, due: fmtDate(f.due), delay: '—', status: 'On track' }, ...p.orders],
      inventory: p.inventory.map((i) => (i.sku === f.sku ? { ...i, status: 'Restocking', incoming: (i.incoming || 0) + qty } : i)),
      alternatives: p.alternatives.map((a) => (a.id === f.altId ? { ...a, accepted: true } : a)),
    }, `Purchase order ${po} (${qty.toLocaleString()} × ${f.item}) sent to ${f.supplier}`, 'SupplyGuard AI'))
    toast(`${po} created for ${f.supplier}`)
  }
  const receiveOrder = (po) => {
    const o = s.orders.find((x) => x.po === po)
    setS((p) => log({
      ...p,
      orders: p.orders.map((x) => (x.po === po ? { ...x, status: 'Received', delay: '—' } : x)),
      inventory: p.inventory.map((i) => {
        if (i.sku !== o.sku) return i
        const stock = i.stock + o.qty, incoming = Math.max(0, (i.incoming || 0) - o.qty)
        const burn = Math.max(1, i.stock / i.days)
        return { ...i, stock, incoming, days: Math.round(stock / burn), status: incoming > 0 ? 'Restocking' : stockStatus(stock, i.reorder) }
      }),
    }, `${po} received: ${o.qty.toLocaleString()} × ${o.item} added to inventory`, 'SupplyGuard AI'))
    toast(`${po} marked as received`)
  }

  // ---------- RevenueRecover ----------
  const markPaid = (id) => {
    const inv = s.invoices.find((i) => i.id === id)
    setS((p) => log({ ...p, recovered: p.recovered + inv.amount, invoices: p.invoices.map((i) => (i.id === id ? { ...i, status: 'Paid', age: 0 } : i)) },
      `${id} (${inv.customer}) marked as paid, ${money(inv.amount)} recovered`, 'RevenueRecover AI'))
    toast(`${id} marked as paid`)
  }
  const sendReminder = (kind, id) => {
    const text = kind === 'invoice'
      ? (() => { const i = s.invoices.find((x) => x.id === id); return `Payment reminder sent to ${i.customer} (${i.id}, ${money(i.amount)})` })()
      : (() => { const b = s.bookings.find((x) => x.id === id); return `Booking recovery message sent to ${b.customer} (${b.service})` })()
    setS((p) => log({ ...p, followUps: [{ id: uid('f'), text, t: new Date().toISOString() }, ...p.followUps].slice(0, 30) }, text, 'RevenueRecover AI'))
    toast('Reminder sent (simulated)')
  }
  const addInvoice = ({ customer, amount, due }) => {
    const days = Math.floor((Date.now() - new Date(due + 'T23:59:59')) / 864e5)
    const overdue = days > 0
    const id = `INV-${3080 + s.invoices.length}`
    setS((p) => log({ ...p, invoices: [{ id, customer, amount: Number(amount), due: fmtDate(due), age: overdue ? days : 0, status: overdue ? 'Overdue' : 'Pending' }, ...p.invoices] },
      `Invoice ${id} for ${customer} (${money(amount)}) created`, 'RevenueRecover AI', overdue))
    toast(`Invoice ${id} created`)
  }
  const addBooking = ({ customer, service, value, dropped }) => {
    setS((p) => log({ ...p, bookings: [{ id: uid('b'), customer, service, value: Number(value), dropped, t: new Date().toISOString(), status: 'Abandoned' }, ...p.bookings] },
      `Abandoned booking logged for ${customer} (${service})`, 'RevenueRecover AI', true))
    toast('Booking added')
  }
  const recoverBooking = (id) => {
    const b = s.bookings.find((x) => x.id === id)
    setS((p) => log({ ...p, recovered: p.recovered + b.value, bookings: p.bookings.map((x) => (x.id === id ? { ...x, status: 'Recovered' } : x)) },
      `Booking for ${b.customer} recovered, ${money(b.value)} secured`, 'RevenueRecover AI'))
    toast('Booking marked as recovered')
  }

  // ---------- FieldForce ----------
  const assignJob = (jobId, empId) => {
    const job = s.jobs.find((j) => j.id === jobId), emp = s.employees.find((e) => e.id === empId)
    setS((p) => {
      const assigned = { ...p.jobs.find((j) => j.id === jobId), employee: empId, status: 'In progress' }
      return log({ ...p, jobs: [assigned, ...p.jobs.filter((j) => j.id !== jobId)] }, `${job.title} assigned to ${emp.name}`, 'FieldForce AI')
    })
    toast(`${job.title} assigned to ${emp.name}`)
  }
  const completeJob = (id) => {
    const job = s.jobs.find((j) => j.id === id), emp = s.employees.find((e) => e.id === job.employee)
    setS((p) => log({ ...p, jobs: p.jobs.map((j) => (j.id === id ? { ...j, status: 'Completed' } : j)) }, `${job.title} completed by ${emp?.name}`, 'FieldForce AI'))
    toast(`${job.title} completed, ${emp?.name} is free`)
  }
  const toggleOffDuty = (id) => {
    const e = s.employees.find((x) => x.id === id)
    setS((p) => ({ ...p, employees: p.employees.map((x) => (x.id === id ? { ...x, off: !x.off } : x)) }))
    toast(`${e.name} is now ${e.off ? 'back on duty' : 'off duty'}`, 'info')
  }

  // ---------- Insights, notifications, settings ----------
  const applyInsight = (id) => {
    const i = s.insights.find((x) => x.id === id)
    setS((p) => log({ ...p, insights: p.insights.map((x) => (x.id === id ? { ...x, status: 'applied' } : x)) }, `Approved AI action: ${i.title}`, i.agent))
    toast('Recommendation approved')
  }
  const dismissInsight = (id) => {
    setS((p) => ({ ...p, insights: p.insights.map((x) => (x.id === id ? { ...x, status: 'dismissed' } : x)) }))
    toast('Insight dismissed', 'info')
  }
  const markRead = (id) => setS((p) => ({ ...p, notifications: p.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }))
  const markAllRead = () => setS((p) => ({ ...p, notifications: p.notifications.map((n) => ({ ...n, read: true })) }))
  const clearNotifications = () => { setS((p) => ({ ...p, notifications: [] })); toast('Notifications cleared', 'info') }
  const saveSettings = (patch) => { setS((p) => ({ ...p, ...patch })); toast('Settings saved') }
  const resetDemo = () => { setS(makeSeed()); toast('Demo data reset', 'info') }

  const value = {
    ...s, ...d, rankFor, createPO, receiveOrder, markPaid, sendReminder, addInvoice, addBooking, recoverBooking,
    assignJob, completeJob, toggleOffDuty, applyInsight, dismissInsight, markRead, markAllRead, clearNotifications, saveSettings, resetDemo,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
