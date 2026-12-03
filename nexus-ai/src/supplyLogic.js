// Pure SupplyGuard calculations. Everything here is derived from AppContext state (inventory, purchase orders, stock history),
// so there is exactly one source of truth and nothing static to drift out of sync.
import { stockStatus, today, daysBetween, uid, mt } from './utils'

export const PO_STATUSES = ['Draft', 'Pending', 'Approved', 'Received', 'Cancelled']
export const OPEN_PO = ['Draft', 'Pending', 'Approved']
export const NO_DATA = 'No data'

export const enrichOrders = (orders) => orders.map((o) => {
  const late = o.status === 'Approved' ? Math.max(0, daysBetween(o.due, today())) : 0
  const health = o.status === 'Approved' ? (late >= 5 ? 'Critical' : late >= 1 ? 'Delayed' : 'On track') : o.status
  return { ...o, total: o.qty * o.unitCost, late, health, delay: late ? `${late} day${late > 1 ? 's' : ''}` : '—' }
})

// incoming = only Approved POs (Draft/Pending are not committed yet; Received is already in stock).
export const enrichInventory = (inventory, orders, godowns) => inventory.map((i) => {
  const incoming = orders.filter((o) => o.sku === i.sku && o.status === 'Approved').reduce((a, o) => a + o.qty, 0)
  const days = i.burn > 0 ? Math.round(i.stock / i.burn) : 999
  return {
    ...i, incoming, days, value: i.stock * i.unitCost,
    godown: godowns.find((g) => g.id === i.godownId)?.name || 'Unassigned',
    status: incoming > 0 ? 'Restocking' : stockStatus(i.stock, i.reorder),
  }
})

const pct = (a, b) => (b ? Math.round((100 * a) / b) : null)
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0)

export function computeSuppliers(inventory, orders) {
  const names = [...new Set([...inventory.map((i) => i.supplier), ...orders.map((o) => o.supplier)])].filter(Boolean)
  return names.map((name) => {
    const pos = orders.filter((o) => o.supplier === name)
    const received = pos.filter((o) => o.status === 'Received')
    const lateOpen = pos.filter((o) => o.status === 'Approved' && o.late > 0)
    const recvLate = received.map((o) => Math.max(0, daysBetween(o.due, o.receivedAt || o.due)))
    const delays = [...recvLate, ...lateOpen.map((o) => o.late)]
    const events = received.length + lateOpen.length
    const onTimeCount = recvLate.filter((d) => d === 0).length
    const ordered = received.reduce((a, o) => a + o.qty, 0)
    const rejected = received.reduce((a, o) => a + (o.rejected || 0), 0)
    const onTime = pct(onTimeCount, events)
    const quality = ordered ? Math.round((100 * (ordered - rejected)) / ordered) : null
    const cats = inventory.filter((i) => i.supplier === name).map((i) => i.category)
    const poCats = pos.map((o) => inventory.find((i) => i.sku === o.sku)?.category).filter(Boolean)
    const all = [...cats, ...poCats]
    const category = all.sort((a, b) => all.filter((x) => x === b).length - all.filter((x) => x === a).length)[0] || '—'
    let status = NO_DATA
    if (onTime !== null) status = onTime >= 85 && (quality ?? 100) >= 90 ? 'Good' : onTime >= 70 ? 'Delayed' : 'Critical'
    return {
      name, category, onTime, quality, status, events, onTimeCount,
      poCount: pos.filter((o) => o.status !== 'Draft' && o.status !== 'Cancelled').length,
      cancelled: pos.filter((o) => o.status === 'Cancelled').length,
      avgDelay: delays.length ? +mean(delays).toFixed(1) : null,
      spend: received.reduce((a, o) => a + o.total, 0),
      openValue: pos.filter((o) => o.status === 'Approved' || o.status === 'Pending').reduce((a, o) => a + o.total, 0),
    }
  })
}

const tone = (v) => (v >= 70 ? 'red' : v >= 50 ? 'amber' : v >= 30 ? 'violet' : 'blue')
export function computeRisks(inventory, orders) {
  const live = orders.filter((o) => o.status === 'Received' || o.status === 'Approved' || o.status === 'Pending')
  // 1. SKUs that depend on one supplier only
  const single = inventory.filter((i) => new Set([i.supplier, ...live.filter((o) => o.sku === i.sku).map((o) => o.supplier)]).size === 1)
  const dep = inventory.length ? Math.round((100 * single.length) / inventory.length) : 0
  // 2. lead-time volatility: spread of delivery delay (days)
  const delays = orders.filter((o) => o.status === 'Received').map((o) => Math.max(0, daysBetween(o.due, o.receivedAt || o.due)))
    .concat(orders.filter((o) => o.status === 'Approved').map((o) => o.late))
  const sd = delays.length ? Math.sqrt(mean(delays.map((x) => (x - mean(delays)) ** 2))) : 0
  const lead = Math.min(100, Math.round(sd * 15))
  // 3. price fluctuation: average (max-min)/mean unit cost per SKU across POs
  const spreads = [...new Set(live.map((o) => o.sku))].map((sku) => {
    const c = live.filter((o) => o.sku === sku).map((o) => o.unitCost)
    return c.length > 1 ? (Math.max(...c) - Math.min(...c)) / mean(c) : null
  }).filter((x) => x !== null)
  const price = Math.min(100, Math.round(mean(spreads) * 100 * 5))
  // 4. logistics disruption: share of delivered / in-transit POs that were or are late
  const tracked = orders.filter((o) => o.status === 'Received' || o.status === 'Approved')
  const lateCount = delays.filter((d) => d > 0).length
  const logi = tracked.length ? Math.round((100 * lateCount) / tracked.length) : 0
  return [
    { name: 'Single-supplier dependency', value: dep, tone: tone(dep), note: `${single.length} of ${inventory.length} SKUs rely on one supplier` },
    { name: 'Lead-time volatility', value: lead, tone: tone(lead), note: delays.length ? `Delay std. deviation ${sd.toFixed(1)} days` : 'No delivery data yet' },
    { name: 'Price fluctuation', value: price, tone: tone(price), note: spreads.length ? `Avg. PO price spread ${(mean(spreads) * 100).toFixed(1)}%` : 'Needs 2+ POs per SKU' },
    { name: 'Logistics disruption', value: logi, tone: tone(logi), note: `${lateCount} of ${tracked.length} POs late` },
  ]
}

export function deriveSupply(s) {
  const orders = enrichOrders(s.purchaseOrders)
  const inventory = enrichInventory(s.inventory, orders, s.godowns)
  return { orders, inventory, suppliers: computeSuppliers(inventory, orders), risks: computeRisks(inventory, orders) }
}

// ---------- simulated AI recommendations ----------
const AGENT = 'SupplyGuard AI'
const mk = (key, type, priority, title, body, action) => ({ id: uid('i'), key, type, priority, title, body, action, agent: AGENT, status: 'new', source: 'generated', createdAt: new Date().toISOString() })

export function candidateInsights(s) {
  const { orders, inventory, suppliers } = deriveSupply(s)
  const out = []
  const covered = (sku) => orders.some((o) => o.sku === sku && OPEN_PO.includes(o.status))
  const reorderQty = (i) => Math.max(1, Math.ceil(i.reorder * 2 - i.stock - i.incoming))
  inventory.forEach((i) => {
    if (!covered(i.sku) && (i.status === 'Critical' || i.status === 'Low Stock')) {
      const qty = reorderQty(i), act = { type: 'draftPO', sku: i.sku, qty, supplier: i.supplier, unitCost: i.unitCost }
      const tail = `Suggested reorder: ${qty.toLocaleString()} units from ${i.supplier} (about ${mt(qty * i.unitCost)}).`
      if (i.status === 'Critical' || i.days <= 7) out.push(mk(`reorder:${i.sku}`, 'Alert', 'High', i.days < 999 ? `${i.item} will run out in ${i.days} days` : `${i.item} is critically low`, `Only ${i.stock.toLocaleString()} units left against a reorder level of ${i.reorder.toLocaleString()}. ${tail}`, act))
      else out.push(mk(`reorder:${i.sku}`, 'Recommendation', 'Medium', `Reorder ${i.item}: below reorder level`, `${i.stock.toLocaleString()} units on hand (reorder level ${i.reorder.toLocaleString()}, ${i.days} days of cover). ${tail}`, act))
    }
    if (i.burn > 0 && i.stock > i.reorder * 3 && i.days > 90 && !covered(i.sku)) {
      const level = Math.max(1, Math.ceil(i.reorder * 0.7))
      out.push(mk(`overstock:${i.sku}`, 'Opportunity', 'Low', `${i.item} looks overstocked`, `${i.days} days of cover is well above the reorder level. Lowering the reorder level from ${i.reorder.toLocaleString()} to ${level.toLocaleString()} frees working capital.`, { type: 'setReorder', sku: i.sku, level }))
    }
  })
  orders.filter((o) => o.status === 'Approved' && o.late > 0).forEach((o) => {
    const alt = (s.alternatives || []).filter((a) => a.sku === o.sku && a.name !== o.supplier).sort((a, b) => b.match - a.match)[0]
    if (alt) out.push(mk(`late:${o.po}`, 'Recommendation', o.late >= 5 ? 'High' : 'Medium', `Switch ${o.item} to ${alt.name}`, `${o.supplier} is ${o.late} days late on ${o.po}. ${alt.name}: ${alt.match}% match, ${alt.price} price, ${alt.lead} lead time. A draft PO for ${o.qty.toLocaleString()} units will be created for review.`, { type: 'draftPO', sku: o.sku, qty: o.qty, supplier: alt.name, unitCost: alt.unitCost, altId: alt.id }))
    else out.push(mk(`late:${o.po}`, 'Alert', o.late >= 5 ? 'High' : 'Medium', `${o.po} from ${o.supplier} is ${o.late} days late`, 'No alternative supplier is on file. Escalate with the supplier and confirm a new delivery date.', { type: 'review' }))
  })
  suppliers.filter((x) => x.onTime !== null && x.events >= 3 && x.onTime < 70).forEach((x) => {
    out.push(mk(`supplier:${x.name}`, 'Alert', x.onTime < 60 ? 'High' : 'Medium', `${x.name}: only ${x.onTime}% on-time delivery`, `${x.onTimeCount} of ${x.events} tracked orders arrived on time (average delay ${x.avgDelay} days). Consider moving volume to an alternative supplier.`, { type: 'review' }))
  })
  const cutoff = Date.now() - 14 * 864e5
  ;(s.stockHistory || []).filter((h) => h.type === 'Weekly Update' && h.change !== 0 && h.prev > 0 && new Date(h.t) > cutoff && Math.abs(h.change) / h.prev >= 0.1).forEach((h) => {
    const p = Math.round((100 * Math.abs(h.change)) / h.prev)
    out.push(mk(`variance:${h.id}`, 'Insight', 'Medium', `${h.item}: physical count ${h.change < 0 ? 'below' : 'above'} system by ${p}%`, `The weekly count found ${Math.abs(h.change).toLocaleString()} units ${h.change < 0 ? 'missing' : 'extra'}. Check for shrinkage, mis-picks or unrecorded receipts.`, { type: 'review' }))
  })
  return out
}

// Returns { add, resolve }: new insights to add, and ids of open generated insights whose condition no longer holds.
export function planInsights(s) {
  const cands = candidateInsights(s)
  const keys = new Set(cands.map((c) => c.key))
  const weekAgo = Date.now() - 7 * 864e5
  const blocked = (key) => (s.insights || []).some((i) => i.key === key && (['new', 'approved', 'dismissed'].includes(i.status) || (i.status === 'applied' && new Date(i.appliedAt || 0) > weekAgo)))
  return {
    add: cands.filter((c) => !blocked(c.key)),
    resolve: (s.insights || []).filter((i) => i.source === 'generated' && ['new', 'approved'].includes(i.status) && !keys.has(i.key)).map((i) => i.id),
  }
}

// ---------- validation (pure; used by AppContext actions and by the forms for inline errors) ----------
const isInt = (v) => v !== '' && v !== null && v !== undefined && Number.isInteger(Number(v))
const isNum = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(new Date(v + 'T00:00:00').getTime())
export const godownUnits = (inventory, id, skipSku) => inventory.filter((i) => i.godownId === id && i.sku !== skipSku).reduce((a, i) => a + i.stock, 0)

export function validateGodown(f, { godowns, inventory }, id) {
  const e = {}, name = (f.name || '').trim(), code = (f.code || '').trim().toUpperCase()
  if (!name) e.name = 'Name is required'
  else if (godowns.some((g) => g.id !== id && g.name.toLowerCase() === name.toLowerCase())) e.name = 'A godown with this name already exists'
  if (!code) e.code = 'Code is required'
  else if (godowns.some((g) => g.id !== id && g.code.toUpperCase() === code)) e.code = 'This code is already used'
  if (!(f.location || '').trim()) e.location = 'Location is required'
  if (!(f.manager || '').trim()) e.manager = 'Manager is required'
  if ((f.phone || '').trim() && !/^\+?[\d][\d\s-]{5,}$/.test(f.phone.trim())) e.phone = 'Enter a valid phone number'
  if (!isInt(f.capacity) || Number(f.capacity) <= 0) e.capacity = 'Capacity must be a whole number above 0'
  else if (id && Number(f.capacity) < godownUnits(inventory, id)) e.capacity = `Capacity is below the ${godownUnits(inventory, id).toLocaleString()} units currently stored`
  return e
}

export function validateItem(f, { inventory, godowns }, editing) {
  const e = {}, sku = (f.sku || '').trim().toUpperCase()
  if (!editing) {
    if (!/^[A-Z0-9][A-Z0-9-]{1,29}$/.test(sku)) e.sku = 'Use 2-30 letters, numbers or dashes'
    else if (inventory.some((i) => i.sku === sku)) e.sku = 'This SKU already exists'
  }
  if (!(f.item || '').trim()) e.item = 'Item name is required'
  if (!(f.category || '').trim()) e.category = 'Category is required'
  if (!(f.supplier || '').trim()) e.supplier = 'Supplier is required'
  if (!isNum(f.unitCost) || Number(f.unitCost) < 0) e.unitCost = 'Enter a unit cost of 0 or more'
  if (!isInt(f.reorder) || Number(f.reorder) < 1) e.reorder = 'Reorder level must be a whole number of at least 1'
  if (!isNum(f.burn) || Number(f.burn) < 0) e.burn = 'Daily usage must be 0 or more'
  if (!editing && (!isInt(f.stock) || Number(f.stock) < 0)) e.stock = 'Stock must be a whole number, 0 or more'
  const g = godowns.find((x) => x.id === f.godownId)
  if (!g) e.godownId = 'Choose a godown'
  else {
    const units = editing ? inventory.find((i) => i.sku === sku)?.stock || 0 : Number(f.stock) || 0
    const moving = !editing || inventory.find((i) => i.sku === sku)?.godownId !== g.id
    if (!editing && g.status !== 'Active') e.godownId = 'This godown is inactive'
    else if (moving && godownUnits(inventory, g.id, sku) + units > g.capacity) e.godownId = `Not enough free capacity (${Math.max(0, g.capacity - godownUnits(inventory, g.id, sku)).toLocaleString()} units free)`
  }
  return e
}

export function validatePO(f, { inventory, purchaseOrders }, editing) {
  const e = {}
  if (!inventory.some((i) => i.sku === f.sku)) e.sku = 'Choose an item'
  if (!(f.supplier || '').trim()) e.supplier = 'Supplier is required'
  if (!isInt(f.qty) || Number(f.qty) < 1 || Number(f.qty) > 1e6) e.qty = 'Quantity must be a whole number from 1 to 1,000,000'
  if (!isNum(f.unitCost) || Number(f.unitCost) < 0) e.unitCost = 'Enter a unit cost of 0 or more'
  const from = editing ? editing.orderDate : today()
  if (!isDate(f.due)) e.due = 'Expected delivery date is required'
  else if (f.due < from) e.due = 'Delivery date cannot be before the order date'
  if ((f.remarks || '').length > 200) e.remarks = 'Keep remarks under 200 characters'
  const dup = purchaseOrders.find((o) => o.po !== editing?.po && OPEN_PO.includes(o.status) && o.sku === f.sku && o.supplier.toLowerCase() === (f.supplier || '').trim().toLowerCase() && o.qty === Number(f.qty) && o.due === f.due)
  if (!e.qty && !e.due && dup) e.form = `An identical open order (${dup.po}) already exists`
  return e
}

export function validateReceive(f, po) {
  const e = {}
  if (!isDate(f.receivedAt)) e.receivedAt = 'Received date is required'
  else if (f.receivedAt < po.orderDate) e.receivedAt = 'Cannot be before the order date'
  else if (f.receivedAt > today()) e.receivedAt = 'Cannot be in the future'
  if (!isInt(f.rejected) || Number(f.rejected) < 0 || Number(f.rejected) > po.qty) e.rejected = `Rejected units must be a whole number from 0 to ${po.qty}`
  return e
}

export function validateWeekly({ date, rows }, inventory) {
  const e = {}
  if (!isDate(date)) e.date = 'Choose the count date'
  else if (date > today()) e.date = 'Count date cannot be in the future'
  let counted = 0
  rows.forEach((r) => {
    if (r.physical === '' || r.physical === undefined) return
    counted++
    const it = inventory.find((i) => i.sku === r.sku)
    if (!it) return
    if (!isInt(r.physical) || Number(r.physical) < 0) { e[r.sku] = 'Whole number, 0 or more'; return }
    const diff = Number(r.physical) - it.stock
    if (diff !== 0 && Math.abs(diff) / Math.max(it.stock, 1) >= 0.1 && !(r.remarks || '').trim()) e[r.sku] = 'Remarks required for a difference of 10% or more'
  })
  if (!counted) e.form = 'Enter at least one physical count'
  return e
}
