import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { makeSeed, seedHistory, OTHER_STOCK_VALUE } from './data/seed'
import { useToast } from './components/Toast'
import { uid, stockStatus, mt, setCurrency, today, addDays, fmtText } from './utils'
import { deriveSupply, planInsights, validateGodown, validateItem, validatePO, validateReceive, validateWeekly, godownUnits, OPEN_PO } from './supplyLogic'

const KEY = 'nexus-ai-state-v3'
const OLD_KEY = 'nexus-ai-state-v2'
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

// v2 → v3: keep the user's data, convert old "orders" into purchase orders, add godowns / stock history.
const migrate = (o) => {
  const seed = makeSeed()
  const gd = Object.fromEntries(seed.inventory.map((i) => [i.sku, i.godownId]))
  const inventory = (o.inventory || []).map((i) => ({ sku: i.sku, item: i.item, category: i.category, supplier: i.supplier, unitCost: i.unitCost, stock: i.stock, reorder: i.reorder, burn: +(i.stock / Math.max(1, i.days || 10)).toFixed(2), godownId: gd[i.sku] || 'gd1', updatedAt: new Date().toISOString() }))
  const cost = Object.fromEntries(inventory.map((i) => [i.sku, i.unitCost]))
  const converted = (o.orders || []).map((x) => {
    const m = /(\d+)/.exec(x.delay || ''), rec = x.status === 'Received'
    return { po: x.po, supplier: x.supplier, sku: x.sku, item: x.item, qty: x.qty, unitCost: cost[x.sku] || 0, orderDate: addDays(-7), due: rec ? addDays(-1) : m ? addDays(-Number(m[1])) : addDays(7), receivedAt: rec ? today() : null, rejected: 0, status: rec ? 'Received' : 'Approved', remarks: 'Migrated from earlier version', altId: null, timeline: [{ status: rec ? 'Received' : 'Approved', t: new Date().toISOString() }] }
  })
  const historic = seed.purchaseOrders.filter((x) => x.status === 'Received' && Number(x.po.slice(3)) < 2271)
  const purchaseOrders = [...converted, ...historic]
  const maxPo = Math.max(2289, ...purchaseOrders.map((x) => Number(x.po.slice(3)) || 0))
  const keep = (o.insights || []).filter((i) => i.agent !== 'SupplyGuard AI')
  const merged = { ...seed, ...o, inventory, purchaseOrders, godowns: seed.godowns, stockHistory: seedHistory(inventory), seq: { po: maxPo + 1, gd: 5 }, insights: keep }
  delete merged.orders
  merged.insights = [...planInsights(merged).add, ...keep]
  return merged
}
const load = () => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...makeSeed(), ...JSON.parse(raw) }
    const old = localStorage.getItem(OLD_KEY)
    if (old) return migrate(JSON.parse(old))
  } catch { /* fall through to seed */ }
  return makeSeed()
}
const AGENT_PREF = { 'SupplyGuard AI': 'supply', 'RevenueRecover AI': 'invoice', 'FieldForce AI': 'workforce' }

// Pure helper: add an activity entry (and optionally an unread notification) to a state object.
// Money inside `text` is written with mt() so it re-renders in the currently selected currency.
const log = (s, text, agent, alert = false) => {
  const t = new Date().toISOString()
  const notify = alert && s.prefs[AGENT_PREF[agent]] !== false
  return {
    ...s,
    activities: [{ id: uid('a'), text, agent, t }, ...s.activities].slice(0, 40),
    notifications: notify ? [{ id: uid('n'), text, t, read: false }, ...s.notifications].slice(0, 40) : s.notifications,
  }
}
const SUP = 'SupplyGuard AI'
const rank = { 'In Stock': 0, 'Low Stock': 1, Critical: 2 }
// Notify when an item's stock level got worse (e.g. a weekly count came in low).
const lowAlerts = (p, pairs) => pairs.reduce((acc, [b, a]) => {
  const was = stockStatus(b.stock, b.reorder), now = stockStatus(a.stock, a.reorder)
  return rank[now] > rank[was] ? log(acc, `${a.item} is now ${now}: ${a.stock.toLocaleString()} units (reorder level ${a.reorder.toLocaleString()})`, SUP, true) : acc
}, p)
// Auto-resolve generated insights whose condition no longer holds (e.g. the PO was received).
const sync = (p) => {
  const { resolve } = planInsights(p)
  return resolve.length ? { ...p, insights: p.insights.map((i) => (resolve.includes(i.id) ? { ...i, status: 'resolved' } : i)) } : p
}
const poStamp = (status, note) => ({ status, t: new Date().toISOString(), ...(note ? { note } : {}) })
const TRANSITIONS = { Draft: ['Pending', 'Cancelled'], Pending: ['Approved', 'Cancelled', 'Draft'], Approved: ['Cancelled'] }

export function AppProvider({ children }) {
  const toast = useToast()
  const [s, setS] = useState(load)
  const ref = useRef(s) // always the latest committed state, so rapid double-clicks cannot act on stale data
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage unavailable */ } }, [s])
  setCurrency(s.business.currency)

  // Single write path. fn(prev) returns the next state, or `prev` itself for a no-op (returns false in that case).
  const upd = (fn) => { const n = fn(ref.current); if (n === ref.current) return false; ref.current = n; setS(n); return true }
  const updSupply = (fn) => upd((p) => { const n = fn(p); return n === p ? p : sync(n) })

  // ---------- derived values (single source of truth for KPIs) ----------
  const d = useMemo(() => {
    const sup = deriveSupply(s)
    const employees = s.employees.map((e) => {
      const active = s.jobs.filter((j) => j.employee === e.id && j.status === 'In progress')
      const util = e.off ? 0 : Math.min(100, e.base + active.reduce((a, j) => a + j.load, 0))
      return { ...e, util, active: active.length, status: e.off ? 'Off Duty' : active.length ? 'On Job' : 'Available' }
    })
    const sum = (l) => l.reduce((a, i) => a + i.amount, 0)
    const unpaid = s.invoices.filter((i) => i.status !== 'Paid')
    const overdueList = s.invoices.filter((i) => i.status === 'Overdue')
    const abandoned = s.bookings.filter((b) => b.status === 'Abandoned')
    const lowItems = sup.inventory.filter((i) => i.status === 'Low Stock' || i.status === 'Critical')
    const lateOrders = sup.orders.filter((o) => o.health === 'Delayed' || o.health === 'Critical')
    const atRisk = sup.inventory.filter((i) => lowItems.includes(i) || lateOrders.some((o) => o.sku === i.sku))
    const godowns = s.godowns.map((g) => {
      const items = sup.inventory.filter((i) => i.godownId === g.id)
      const units = items.reduce((a, i) => a + i.stock, 0)
      return { ...g, items: items.length, units, value: items.reduce((a, i) => a + i.value, 0), util: g.capacity ? Math.round((100 * units) / g.capacity) : 0 }
    })
    return {
      employees, godowns,
      inventory: sup.inventory, purchaseOrders: sup.orders, supplierStats: sup.suppliers, supplyRisks: sup.risks,
      inventoryValue: OTHER_STOCK_VALUE + sup.inventory.reduce((a, i) => a + i.value, 0),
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
        supply: [...atRisk].sort((a, b) => a.days - b.days)[0] || null,
        revenue: [...overdueList].sort((a, b) => b.amount - a.amount)[0] || null,
        field: s.jobs.find((j) => j.status === 'Pending') || null,
      },
    }
  }, [s])

  // Rank available employees for a job: skill match + spare capacity + same location.
  const rankFor = (job) => d.employees.filter((e) => e.status === 'Available')
    .map((e) => ({ emp: e, score: Math.min(99, Math.round((e.skill === job.skill ? 60 : 20) + (100 - e.util) * 0.3 + (e.location === job.location ? 10 : 0))) }))
    .sort((a, b) => b.score - a.score)

  // ---------- validation wrappers (read the latest state) ----------
  const checkGodown = (f, id) => validateGodown(f, ref.current, id)
  const checkItem = (f, editing) => validateItem(f, ref.current, editing)
  const checkPO = (f, editing) => validatePO(f, ref.current, editing)
  const checkWeekly = (f) => validateWeekly(f, ref.current.inventory)

  // ---------- Godowns ----------
  const addGodown = (f) => {
    const errors = validateGodown(f, ref.current)
    if (Object.keys(errors).length) return { ok: false, errors }
    const g = { id: uid('gd'), code: f.code.trim().toUpperCase(), name: f.name.trim(), location: f.location.trim(), manager: f.manager.trim(), phone: (f.phone || '').trim(), capacity: Number(f.capacity), status: f.status || 'Active', createdAt: new Date().toISOString() }
    upd((p) => log({ ...p, godowns: [...p.godowns, g], seq: { ...p.seq, gd: (p.seq.gd || 5) + 1 } }, `Godown ${g.name} (${g.code}) added`, SUP))
    toast(`${g.name} added`)
    return { ok: true }
  }
  const editGodown = (id, f) => {
    const errors = validateGodown(f, ref.current, id)
    if (Object.keys(errors).length) return { ok: false, errors }
    upd((p) => log({ ...p, godowns: p.godowns.map((g) => (g.id === id ? { ...g, code: f.code.trim().toUpperCase(), name: f.name.trim(), location: f.location.trim(), manager: f.manager.trim(), phone: (f.phone || '').trim(), capacity: Number(f.capacity), status: f.status } : g)) }, `Godown ${f.name.trim()} updated`, SUP))
    toast('Godown updated')
    return { ok: true }
  }
  const deleteGodown = (id) => {
    const g = ref.current.godowns.find((x) => x.id === id)
    const n = ref.current.inventory.filter((i) => i.godownId === id).length
    if (!g) return { ok: false }
    if (n) { toast(`${g.name} still holds ${n} item${n > 1 ? 's' : ''}. Move or delete them first.`, 'error'); return { ok: false } }
    upd((p) => log({ ...p, godowns: p.godowns.filter((x) => x.id !== id) }, `Godown ${g.name} (${g.code}) deleted`, SUP))
    toast(`${g.name} deleted`)
    return { ok: true }
  }

  // ---------- Inventory ----------
  const addItem = (f) => {
    const errors = validateItem(f, ref.current)
    if (Object.keys(errors).length) return { ok: false, errors }
    const sku = f.sku.trim().toUpperCase(), stock = Number(f.stock), now = new Date().toISOString()
    const it = { sku, item: f.item.trim(), category: f.category.trim(), supplier: f.supplier.trim(), unitCost: Number(f.unitCost), stock, reorder: Number(f.reorder), burn: Number(f.burn), godownId: f.godownId, updatedAt: now }
    updSupply((p) => lowAlerts(log({
      ...p, inventory: [it, ...p.inventory],
      stockHistory: [{ id: uid('h'), sku, item: it.item, godownId: it.godownId, t: now, prev: 0, current: stock, change: stock, type: 'Item Created', remarks: 'Opening stock' }, ...p.stockHistory],
    }, `Inventory item ${it.item} (${sku}) added with ${stock.toLocaleString()} units`, SUP), [[{ ...it, stock: it.reorder }, it]]))
    toast(`${it.item} added`)
    return { ok: true }
  }
  const editItem = (sku, f) => {
    const errors = validateItem({ ...f, sku }, ref.current, true)
    if (Object.keys(errors).length) return { ok: false, errors }
    const now = new Date().toISOString()
    updSupply((p) => {
      const old = p.inventory.find((i) => i.sku === sku)
      if (!old) return p
      const next = { ...old, item: f.item.trim(), category: f.category.trim(), supplier: f.supplier.trim(), unitCost: Number(f.unitCost), reorder: Number(f.reorder), burn: Number(f.burn), godownId: f.godownId, updatedAt: now }
      const moved = old.godownId !== next.godownId
      const nm = (id) => p.godowns.find((g) => g.id === id)?.name || 'Unassigned'
      let n = { ...p, inventory: p.inventory.map((i) => (i.sku === sku ? next : i)), purchaseOrders: p.purchaseOrders.map((o) => (o.sku === sku && o.item !== next.item ? { ...o, item: next.item } : o)) }
      if (moved) n = { ...n, stockHistory: [{ id: uid('h'), sku, item: next.item, godownId: next.godownId, t: now, prev: old.stock, current: old.stock, change: 0, type: 'Transfer', remarks: `Moved from ${nm(old.godownId)} to ${nm(next.godownId)}` }, ...n.stockHistory] }
      return lowAlerts(log(n, `Inventory item ${next.item} (${sku}) updated`, SUP), [[old, next]])
    })
    toast('Item updated')
    return { ok: true }
  }
  const deleteItem = (sku) => {
    const it = ref.current.inventory.find((i) => i.sku === sku)
    const open = ref.current.purchaseOrders.filter((o) => o.sku === sku && OPEN_PO.includes(o.status))
    if (!it) return { ok: false }
    if (open.length) { toast(`${it.item} has open purchase orders (${open.map((o) => o.po).join(', ')}). Cancel or receive them first.`, 'error'); return { ok: false } }
    updSupply((p) => log({ ...p, inventory: p.inventory.filter((i) => i.sku !== sku) }, `Inventory item ${it.item} (${sku}) deleted`, SUP))
    toast(`${it.item} deleted`)
    return { ok: true }
  }

  // ---------- Purchase orders ----------
  const poFrom = (f, status, po, extra = {}) => {
    const it = ref.current.inventory.find((i) => i.sku === f.sku)
    return { po, supplier: f.supplier.trim(), sku: f.sku, item: it.item, qty: Number(f.qty), unitCost: Number(f.unitCost), orderDate: today(), due: f.due, receivedAt: null, rejected: 0, status, remarks: (f.remarks || '').trim(), altId: f.altId || null, source: f.source || 'manual', insightId: f.insightId || null, timeline: status === 'Pending' ? [poStamp('Draft'), poStamp('Pending')] : [poStamp('Draft')], ...extra }
  }
  // submit=true creates it straight as "Pending" (awaiting approval); otherwise it is saved as "Draft". Stock is never touched.
  const createPO = (f, submit = false) => {
    const errors = validatePO(f, ref.current)
    if (Object.keys(errors).length) return { ok: false, errors }
    let created
    updSupply((p) => {
      const po = `PO-${p.seq.po}`
      created = poFrom(f, submit ? 'Pending' : 'Draft', po)
      return log({ ...p, seq: { ...p.seq, po: p.seq.po + 1 }, purchaseOrders: [created, ...p.purchaseOrders] },
        submit ? `Purchase order ${po} (${created.qty.toLocaleString()} × ${created.item}) submitted to ${created.supplier} for approval, ${mt(created.qty * created.unitCost)}` : `Draft purchase order ${po} created for ${created.supplier} (${created.qty.toLocaleString()} × ${created.item})`, SUP, submit)
    })
    toast(`${created.po} ${submit ? 'submitted for approval' : 'saved as draft'}`)
    return { ok: true, po: created.po }
  }
  const updatePO = (po, f, submit = false) => {
    const cur = ref.current.purchaseOrders.find((o) => o.po === po)
    if (!cur || cur.status !== 'Draft') { toast('Only draft orders can be edited', 'error'); return { ok: false } }
    const errors = validatePO(f, ref.current, cur)
    if (Object.keys(errors).length) return { ok: false, errors }
    const it = ref.current.inventory.find((i) => i.sku === f.sku)
    updSupply((p) => {
      const c = p.purchaseOrders.find((o) => o.po === po)
      if (!c || c.status !== 'Draft') return p
      const n = { ...c, supplier: f.supplier.trim(), sku: f.sku, item: it.item, qty: Number(f.qty), unitCost: Number(f.unitCost), due: f.due, remarks: (f.remarks || '').trim(), altId: f.altId ?? c.altId, ...(submit ? { status: 'Pending', timeline: [...c.timeline, poStamp('Pending')] } : {}) }
      return log({ ...p, purchaseOrders: p.purchaseOrders.map((o) => (o.po === po ? n : o)) }, submit ? `${po} submitted for approval (${mt(n.qty * n.unitCost)})` : `Draft ${po} updated`, SUP, submit)
    })
    toast(submit ? `${po} submitted for approval` : `${po} updated`)
    return { ok: true }
  }
  // Draft→Pending, Pending→Approved / Draft, any open→Cancelled. Receiving has its own action (receivePO) because it moves stock.
  const setPOStatus = (po, to, note) => {
    let res = { ok: false }
    updSupply((p) => {
      const c = p.purchaseOrders.find((o) => o.po === po)
      if (!c) { res = { ok: false, msg: `${po} no longer exists` }; return p }
      if (!(TRANSITIONS[c.status] || []).includes(to)) { res = { ok: false, msg: `${po} is already ${c.status}` }; return p }
      res = { ok: true }
      const text = {
        Pending: `${po} submitted for approval (${mt(c.qty * c.unitCost)})`,
        Approved: `${po} approved: ${c.qty.toLocaleString()} × ${c.item} from ${c.supplier} now on order (stock unchanged until received)`,
        Draft: `${po} returned to draft`,
        Cancelled: `${po} cancelled${note ? `: ${note}` : ''} (${c.qty.toLocaleString()} × ${c.item}, ${c.supplier})`,
      }[to]
      return log({ ...p, purchaseOrders: p.purchaseOrders.map((o) => (o.po === po ? { ...o, status: to, timeline: [...o.timeline, poStamp(to, note)] } : o)) }, text, SUP, to !== 'Draft')
    })
    if (res.ok) toast(`${po} ${to === 'Draft' ? 'returned to draft' : to.toLowerCase()}`, to === 'Cancelled' ? 'info' : 'success')
    else toast(res.msg || 'Action not allowed', 'error')
    return res
  }
  // The ONLY place a purchase order adds stock. Guarded inside the updater so it can run at most once per PO.
  const receivePO = (po, f) => {
    const cur = ref.current.purchaseOrders.find((o) => o.po === po)
    if (!cur) return { ok: false }
    const errors = validateReceive(f, cur)
    if (Object.keys(errors).length) return { ok: false, errors }
    let res = { ok: false }
    updSupply((p) => {
      const o = p.purchaseOrders.find((x) => x.po === po)
      if (!o || o.status !== 'Approved') { res = { ok: false, msg: o ? `${po} is already ${o.status}. Stock was not changed again.` : `${po} no longer exists` }; return p }
      const it = p.inventory.find((i) => i.sku === o.sku)
      if (!it) { res = { ok: false, msg: `Item ${o.sku} no longer exists in inventory` }; return p }
      const rejected = Number(f.rejected), add = o.qty - rejected, now = new Date().toISOString()
      const t = f.receivedAt === today() ? now : `${f.receivedAt}T12:00:00.000Z`
      const stock = it.stock + add
      const g = p.godowns.find((x) => x.id === it.godownId)
      res = { ok: true, over: g && godownUnits(p.inventory, g.id, it.sku) + stock > g.capacity ? g.name : null }
      return log({
        ...p,
        purchaseOrders: p.purchaseOrders.map((x) => (x.po === po ? { ...x, status: 'Received', receivedAt: f.receivedAt, rejected, remarks: [x.remarks, (f.remarks || '').trim()].filter(Boolean).join(' · '), timeline: [...x.timeline, poStamp('Received', rejected ? `${rejected} rejected` : '')] } : x)),
        inventory: p.inventory.map((i) => (i.sku === o.sku ? { ...i, stock, updatedAt: now } : i)),
        stockHistory: [{ id: uid('h'), sku: o.sku, item: it.item, godownId: it.godownId, t, prev: it.stock, current: stock, change: add, type: 'PO Received', remarks: `${po} from ${o.supplier}${rejected ? `, ${rejected} rejected` : ''}${f.remarks?.trim() ? ` · ${f.remarks.trim()}` : ''}`, ref: po }, ...p.stockHistory],
      }, `${po} received: ${add.toLocaleString()} × ${o.item} added to ${g?.name || 'inventory'}${rejected ? ` (${rejected} rejected)` : ''}`, SUP, true)
    })
    if (res.ok) { toast(`${po} received, stock updated`); if (res.over) toast(`${res.over} is now over its capacity`, 'info') }
    else toast(res.msg || 'Could not receive order', 'error')
    return res
  }
  const deletePO = (po) => {
    let res = { ok: false }
    updSupply((p) => {
      const c = p.purchaseOrders.find((o) => o.po === po)
      if (!c || !['Draft', 'Cancelled'].includes(c.status)) { res = { ok: false }; return p }
      res = { ok: true }
      return log({ ...p, purchaseOrders: p.purchaseOrders.filter((o) => o.po !== po) }, `${c.status === 'Draft' ? 'Draft' : 'Cancelled'} order ${po} deleted`, SUP)
    })
    if (res.ok) toast(`${po} deleted`, 'info'); else toast('Only draft or cancelled orders can be deleted', 'error')
    return res
  }

  // ---------- Weekly stock update ----------
  // Rows: [{ sku, physical, remarks }]. Differences are calculated against the stock at the moment of applying.
  const applyWeeklyUpdate = ({ date, rows, batch }) => {
    const errors = validateWeekly({ date, rows }, ref.current.inventory)
    if (Object.keys(errors).length) return { ok: false, errors }
    let res = { ok: false }
    updSupply((p) => {
      if (p.stockHistory.some((h) => h.batch === batch)) { res = { ok: false, msg: 'This weekly update was already applied' }; return p }
      const now = new Date().toISOString(), t = date === today() ? now : `${date}T12:00:00.000Z`
      const entries = [], pairs = []
      let inventory = p.inventory
      rows.filter((r) => r.physical !== '' && r.physical !== undefined).forEach((r) => {
        const it = inventory.find((i) => i.sku === r.sku)
        if (!it) return
        const physical = Number(r.physical), change = physical - it.stock
        entries.push({ id: uid('h'), sku: it.sku, item: it.item, godownId: it.godownId, t, prev: it.stock, current: physical, change, type: 'Weekly Update', remarks: (r.remarks || '').trim() || (change === 0 ? 'Count matches system' : 'Physical count adjustment'), batch })
        const next = { ...it, stock: physical, updatedAt: now }
        pairs.push([it, next])
        inventory = inventory.map((i) => (i.sku === it.sku ? next : i))
      })
      if (!entries.length) return p
      const adjusted = entries.filter((e) => e.change !== 0), net = adjusted.reduce((a, e) => a + e.change, 0)
      res = { ok: true, counted: entries.length, adjusted: adjusted.length }
      let n = { ...p, inventory, stockHistory: [...entries, ...p.stockHistory] }
      n = log(n, `Weekly stock update applied: ${entries.length} item${entries.length > 1 ? 's' : ''} counted, ${adjusted.length} adjusted (net ${net > 0 ? '+' : ''}${net.toLocaleString()} units)`, SUP, adjusted.length > 0)
      n = lowAlerts(n, pairs)
      const { add } = planInsights(n) // fresh counts can reveal new shortages / variances
      return add.length ? { ...n, insights: [...add, ...n.insights] } : n
    })
    if (res.ok) toast(`Weekly update applied: ${res.counted} counted, ${res.adjusted} adjusted`)
    else toast(res.msg || 'Nothing to apply', 'error')
    return res
  }

  // ---------- RevenueRecover ----------
  const markPaid = (id) => {
    let inv
    const ok = upd((p) => {
      inv = p.invoices.find((i) => i.id === id)
      if (!inv || inv.status === 'Paid') return p // already paid: never count the money twice
      return log({ ...p, recovered: p.recovered + inv.amount, invoices: p.invoices.map((i) => (i.id === id ? { ...i, status: 'Paid', age: 0 } : i)) },
        `${id} (${inv.customer}) marked as paid, ${mt(inv.amount)} recovered`, 'RevenueRecover AI')
    })
    if (ok) toast(`${id} marked as paid`)
  }
  const sendReminder = (kind, id) => {
    const cur = ref.current
    const text = kind === 'invoice'
      ? (() => { const i = cur.invoices.find((x) => x.id === id); return `Payment reminder sent to ${i.customer} (${i.id}, ${mt(i.amount)})` })()
      : (() => { const b = cur.bookings.find((x) => x.id === id); return `Booking recovery message sent to ${b.customer} (${b.service})` })()
    upd((p) => log({ ...p, followUps: [{ id: uid('f'), text, t: new Date().toISOString() }, ...p.followUps].slice(0, 30) }, text, 'RevenueRecover AI'))
    toast('Reminder sent (simulated)')
  }
  const addInvoice = ({ customer, amount, due }) => {
    const days = Math.floor((Date.now() - new Date(due + 'T23:59:59')) / 864e5)
    const overdue = days > 0
    const id = `INV-${3080 + ref.current.invoices.length}`
    const dueLabel = new Date(due + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
    upd((p) => log({ ...p, invoices: [{ id, customer, amount: Number(amount), due: dueLabel, age: overdue ? days : 0, status: overdue ? 'Overdue' : 'Pending' }, ...p.invoices] },
      `Invoice ${id} for ${customer} (${mt(amount)}) created`, 'RevenueRecover AI', overdue))
    toast(`Invoice ${id} created`)
  }
  const addBooking = ({ customer, service, value, dropped }) => {
    upd((p) => log({ ...p, bookings: [{ id: uid('b'), customer, service, value: Number(value), dropped, t: new Date().toISOString(), status: 'Abandoned' }, ...p.bookings] },
      `Abandoned booking logged for ${customer} (${service})`, 'RevenueRecover AI', true))
    toast('Booking added')
  }
  const recoverBooking = (id) => {
    let b
    const ok = upd((p) => {
      b = p.bookings.find((x) => x.id === id)
      if (!b || b.status !== 'Abandoned') return p
      return log({ ...p, recovered: p.recovered + b.value, bookings: p.bookings.map((x) => (x.id === id ? { ...x, status: 'Recovered' } : x)) },
        `Booking for ${b.customer} recovered, ${mt(b.value)} secured`, 'RevenueRecover AI')
    })
    if (ok) toast('Booking marked as recovered')
  }

  // ---------- FieldForce ----------
  const assignJob = (jobId, empId) => {
    const emp = ref.current.employees.find((e) => e.id === empId)
    let job
    const ok = upd((p) => {
      job = p.jobs.find((j) => j.id === jobId)
      if (!job || job.status !== 'Pending') return p
      const assigned = { ...job, employee: empId, status: 'In progress' }
      return log({ ...p, jobs: [assigned, ...p.jobs.filter((j) => j.id !== jobId)] }, `${job.title} assigned to ${emp.name}`, 'FieldForce AI')
    })
    if (ok) toast(`${job.title} assigned to ${emp.name}`)
  }
  const completeJob = (id) => {
    let job, emp
    const ok = upd((p) => {
      job = p.jobs.find((j) => j.id === id)
      if (!job || job.status !== 'In progress') return p
      emp = p.employees.find((e) => e.id === job.employee)
      return log({ ...p, jobs: p.jobs.map((j) => (j.id === id ? { ...j, status: 'Completed' } : j)) }, `${job.title} completed by ${emp?.name}`, 'FieldForce AI')
    })
    if (ok) toast(`${job.title} completed, ${emp?.name} is free`)
  }
  const toggleOffDuty = (id) => {
    const e = ref.current.employees.find((x) => x.id === id)
    upd((p) => ({ ...p, employees: p.employees.map((x) => (x.id === id ? { ...x, off: !x.off } : x)) }))
    toast(`${e.name} is now ${e.off ? 'back on duty' : 'off duty'}`, 'info')
  }

  // ---------- AI insights: generate → approve → apply (or dismiss) ----------
  const generateInsights = () => {
    let res = { add: 0, resolve: 0 }
    updSupply((p) => {
      const { add, resolve } = planInsights(p)
      res = { add: add.length, resolve: resolve.length }
      if (!add.length) return p
      return log({ ...p, insights: [...add, ...p.insights] }, `SupplyGuard AI generated ${add.length} new recommendation${add.length > 1 ? 's' : ''} from current stock, orders and supplier data`, SUP, true)
    })
    toast(res.add ? `${res.add} new recommendation${res.add > 1 ? 's' : ''} generated` : 'No new recommendations. Everything is already covered.', res.add ? 'success' : 'info')
  }
  const approveInsight = (id) => {
    let i
    const ok = upd((p) => {
      i = p.insights.find((x) => x.id === id)
      if (!i || i.status !== 'new') return p
      return log({ ...p, insights: p.insights.map((x) => (x.id === id ? { ...x, status: 'approved', approvedAt: new Date().toISOString() } : x)) }, `Recommendation approved: ${i.title}`, i.agent)
    })
    if (ok) toast('Recommendation approved. Apply it when ready.')
  }
  // Executes the recommendation. Works from "new" (one-click, used on the dashboard) or "approved".
  const applyInsight = (id) => {
    let res = { ok: false }
    updSupply((p) => {
      const i = p.insights.find((x) => x.id === id)
      if (!i || !['new', 'approved'].includes(i.status)) { res = { ok: false, msg: 'This recommendation was already handled' }; return p }
      const a = i.action
      let n = p, result = null
      if (a?.type === 'draftPO') {
        const open = p.purchaseOrders.find((o) => o.sku === a.sku && OPEN_PO.includes(o.status) && (!a.altId || o.supplier === a.supplier))
        if (open) { res = { ok: false, msg: `${open.po} already covers this item. Dismiss or review that order instead.` }; return p }
        const it = p.inventory.find((x) => x.sku === a.sku)
        if (!it) { res = { ok: false, msg: 'The item no longer exists' }; return p }
        const po = `PO-${p.seq.po}`
        const due = addDays(Math.max(3, parseInt((p.alternatives.find((x) => x.id === a.altId)?.lead || '7'), 10) || 7))
        const rec = { po, supplier: a.supplier, sku: a.sku, item: it.item, qty: a.qty, unitCost: a.unitCost, orderDate: today(), due, receivedAt: null, rejected: 0, status: 'Draft', remarks: `Created from AI recommendation: ${i.title}`, altId: a.altId || null, source: 'AI', insightId: i.id, timeline: [poStamp('Draft', 'From AI recommendation')] }
        n = { ...p, seq: { ...p.seq, po: p.seq.po + 1 }, purchaseOrders: [rec, ...p.purchaseOrders] }
        result = `Draft ${po} created. Review and submit it in Purchase Orders.`
      } else if (a?.type === 'setReorder') {
        n = { ...p, inventory: p.inventory.map((x) => (x.sku === a.sku ? { ...x, reorder: a.level, updatedAt: new Date().toISOString() } : x)) }
        result = `Reorder level changed to ${a.level.toLocaleString()}.`
      } else if (a?.type === 'review') result = 'Logged for follow-up.'
      res = { ok: true, result }
      n = { ...n, insights: n.insights.map((x) => (x.id === id ? { ...x, status: 'applied', appliedAt: new Date().toISOString(), result } : x)) }
      return log(n, `Applied AI recommendation: ${fmtText(i.title)}${result ? ` (${result})` : ''}`, i.agent, a?.type === 'draftPO')
    })
    if (res.ok) toast(res.result || 'Recommendation applied')
    else toast(res.msg || 'Could not apply', 'error')
    return res
  }
  const dismissInsight = (id) => {
    const ok = upd((p) => {
      const i = p.insights.find((x) => x.id === id)
      if (!i || !['new', 'approved'].includes(i.status)) return p
      return { ...p, insights: p.insights.map((x) => (x.id === id ? { ...x, status: 'dismissed', dismissedAt: new Date().toISOString() } : x)) }
    })
    if (ok) toast('Insight dismissed', 'info')
  }
  const restoreInsight = (id) => {
    const ok = upd((p) => {
      const i = p.insights.find((x) => x.id === id)
      return i?.status === 'dismissed' ? { ...p, insights: p.insights.map((x) => (x.id === id ? { ...x, status: 'new' } : x)) } : p
    })
    if (ok) toast('Insight restored', 'info')
  }

  // ---------- notifications, settings ----------
  const markRead = (id) => upd((p) => ({ ...p, notifications: p.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }))
  const markAllRead = () => upd((p) => ({ ...p, notifications: p.notifications.map((n) => ({ ...n, read: true })) }))
  const clearNotifications = () => { upd((p) => ({ ...p, notifications: [] })); toast('Notifications cleared', 'info') }
  const saveSettings = (patch) => { upd((p) => ({ ...p, ...patch })); toast('Settings saved') }
  const resetDemo = () => { upd(() => makeSeed()); toast('Demo data reset', 'info') }

  const value = {
    ...s, ...d, rankFor,
    checkGodown, checkItem, checkPO, checkWeekly, addGodown, editGodown, deleteGodown, addItem, editItem, deleteItem,
    createPO, updatePO, setPOStatus, receivePO, deletePO, applyWeeklyUpdate,
    markPaid, sendReminder, addInvoice, addBooking, recoverBooking, assignJob, completeJob, toggleOffDuty,
    generateInsights, approveInsight, applyInsight, dismissInsight, restoreInsight, markRead, markAllRead, clearNotifications, saveSettings, resetDemo,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
