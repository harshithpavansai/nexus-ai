import { addDays } from '../utils'
import { planInsights } from '../supplyLogic'
const ago = (m) => new Date(Date.now() - m * 60000).toISOString()
export const OTHER_STOCK_VALUE = 2200000 // value of other warehouse stock not listed individually

export const PERIODS = {
  today: { label: 'Today', compare: 'vs yesterday', labels: ['8am', '10am', '12pm', '2pm', '4pm', '6pm'], recovered: [1.2, 2.8, 3.4, 4.1, 3.6, 2.9], outstanding: [96, 95, 94, 93, 92, 91], delta: { inv: '+0.4%', pend: '-0.8%', emp: '+1', risk: '+1' } },
  week: { label: 'Last 7 Days', compare: 'vs prior 7 days', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], recovered: [3, 5, 4, 7, 6, 3, 4], outstanding: [98, 97, 95, 94, 93, 92, 91], delta: { inv: '+2.1%', pend: '-3.4%', emp: '+2', risk: '+2' } },
  month: { label: 'Last 30 Days', compare: 'vs prior 30 days', labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'], recovered: [9, 12, 11, 15], outstanding: [104, 99, 95, 91], delta: { inv: '+6.2%', pend: '-9.8%', emp: '+4', risk: '-1' } },
}

const inv = (sku, item, category, supplier, unitCost, stock, reorder, days, godownId) =>
  ({ sku, item, category, supplier, unitCost, stock, reorder, burn: +(stock / days).toFixed(2), godownId, updatedAt: ago(60 * 24 * 5) })

export const makeGodowns = () => [
  { id: 'gd1', code: 'GD-001', name: 'Main Warehouse', location: 'Kattedan, Hyderabad', manager: 'Suresh Babu', phone: '+91 98480 11223', capacity: 12000, status: 'Active', createdAt: ago(60 * 24 * 200) },
  { id: 'gd2', code: 'GD-002', name: 'North Depot', location: 'Secunderabad', manager: 'Kavita Rao', phone: '+91 98490 33441', capacity: 6000, status: 'Active', createdAt: ago(60 * 24 * 150) },
  { id: 'gd3', code: 'GD-003', name: 'Packaging Store', location: 'Uppal, Hyderabad', manager: 'Naveen Kumar', phone: '+91 98660 55702', capacity: 3000, status: 'Active', createdAt: ago(60 * 24 * 120) },
  { id: 'gd4', code: 'GD-004', name: 'Old Yard', location: 'Medchal', manager: 'Ramesh Goud', phone: '+91 99890 20015', capacity: 1000, status: 'Inactive', createdAt: ago(60 * 24 * 300) },
]

export const makeInventory = () => [
  inv('STL-COIL-12', 'Steel Coil 1.2mm', 'Metals', 'Orion Metals', 420, 120, 400, 9, 'gd1'),
  inv('ELC-CBL-08', 'Copper Cable 8mm', 'Electrical', 'VoltEdge Electricals', 85, 260, 500, 14, 'gd2'),
  inv('FST-BLT-M10', 'Hex Bolt M10', 'Fasteners', 'Delta Supply Co.', 0.4, 1800, 4000, 12, 'gd2'),
  inv('PLS-ABS-25', 'ABS Pellets 25kg', 'Plastics', 'PolyChem Ltd.', 64, 45, 150, 6, 'gd1'),
  inv('PKG-BOX-L', 'Shipping Box L', 'Packaging', 'PackWise', 1.2, 900, 1500, 18, 'gd3'),
  inv('STL-PLT-05', 'Steel Plate 5mm', 'Metals', 'Orion Metals', 510, 640, 500, 31, 'gd1'),
  inv('ELC-SWT-16', 'Circuit Breaker 16A', 'Electrical', 'VoltEdge Electricals', 22, 980, 600, 40, 'gd2'),
  inv('PLS-PVC-10', 'PVC Pipe 10ft', 'Plastics', 'PolyChem Ltd.', 9, 1400, 800, 36, 'gd1'),
]

// Weekly-count history, walked backwards from the current stock so the latest entry always ends at today's quantity.
export const seedHistory = (inventory) => {
  const days = [5, 12, 19, 26]
  const fr = { 'ELC-CBL-08': [-0.14, 0.06, -0.04, -0.05] }
  return inventory.flatMap((i) => {
    let cur = i.stock
    return days.map((d, n) => {
      const f = (fr[i.sku] || [-0.05, 0.08, -0.04, -0.06])[n]
      const change = Math.round(cur * f), prev = cur - change
      const e = { id: `h-${i.sku}-${n}`, sku: i.sku, item: i.item, godownId: i.godownId, t: ago(d * 1440), prev, current: cur, change, type: 'Weekly Update', remarks: 'Weekly physical count' }
      cur = prev
      return e
    })
  }).sort((a, b) => new Date(b.t) - new Date(a.t))
}

// Historical received POs (drive supplier analytics). spec: o = on time, l = 3 days late, L = 6 days late, r = on time with ~8% rejected.
const makeHistoricPOs = () => {
  let n = 0
  const h = (supplier, lines, spec) => spec.split('').map((c, i) => {
    const [sku, item, cost, qty] = lines[i % lines.length]
    const age = 170 - n * 5, late = c === 'l' ? 3 : c === 'L' ? 6 : 0
    const price = +(cost * [1, 1.02, 0.985, 1.03, 1.01, 0.99, 1.015, 0.995][i % 8]).toFixed(2)
    const po = { po: `PO-${2200 + n++}`, supplier, sku, item, qty, unitCost: price, orderDate: addDays(-(age + 14)), due: addDays(-age), receivedAt: addDays(-age + late), rejected: c === 'r' ? Math.round(qty * 0.08) : 0, status: 'Received', remarks: '', altId: null }
    return { ...po, timeline: [{ status: 'Approved', t: `${po.orderDate}T09:00:00.000Z` }, { status: 'Received', t: `${po.receivedAt}T12:00:00.000Z` }] }
  })
  return [
    ...h('Orion Metals', [['STL-COIL-12', 'Steel Coil 1.2mm', 420, 240], ['STL-PLT-05', 'Steel Plate 5mm', 510, 300]], 'ooroLo'),
    ...h('Delta Supply Co.', [['FST-BLT-M10', 'Hex Bolt M10', 0.4, 2400]], 'ooooo'),
    ...h('VoltEdge Electricals', [['ELC-CBL-08', 'Copper Cable 8mm', 85, 300], ['ELC-SWT-16', 'Circuit Breaker 16A', 22, 360]], 'ooorooo'),
    ...h('PolyChem Ltd.', [['PLS-ABS-25', 'ABS Pellets 25kg', 64, 90], ['PLS-PVC-10', 'PVC Pipe 10ft', 9, 480]], 'oLolr'),
    ...h('PackWise', [['PKG-BOX-L', 'Shipping Box L', 1.2, 900]], 'ooolooor'),
  ]
}
const active = (po, supplier, sku, item, qty, unitCost, dueIn, status, ageDays) => ({
  po, supplier, sku, item, qty, unitCost, orderDate: addDays(-ageDays), due: addDays(dueIn), receivedAt: null, rejected: 0, status, remarks: '', altId: null,
  timeline: [...(status === 'Cancelled' ? ['Draft', 'Cancelled'] : status === 'Pending' ? ['Draft', 'Pending'] : ['Draft', 'Pending', 'Approved']).map((x, k) => ({ status: x, t: new Date(Date.now() - (ageDays * 1440 - k * 60) * 60000).toISOString() }))],
})
export const makePurchaseOrders = () => [
  active('PO-2271', 'Orion Metals', 'STL-COIL-12', 'Steel Coil 1.2mm', 300, 420, -6, 'Approved', 20),
  active('PO-2275', 'PolyChem Ltd.', 'PLS-ABS-25', 'ABS Pellets 25kg', 120, 64, -4, 'Approved', 16),
  active('PO-2280', 'VoltEdge Electricals', 'ELC-CBL-08', 'Copper Cable 8mm', 400, 85, -2, 'Approved', 12),
  active('PO-2284', 'PackWise', 'PKG-BOX-L', 'Shipping Box L', 1000, 1.2, 4, 'Approved', 5),
  active('PO-2286', 'VoltEdge Electricals', 'ELC-SWT-16', 'Circuit Breaker 16A', 300, 22, 9, 'Pending', 1),
  active('PO-2285', 'Orion Metals', 'STL-PLT-05', 'Steel Plate 5mm', 200, 510, -10, 'Cancelled', 25),
  ...makeHistoricPOs(),
]

export const makeSeed = () => {
  const inventory = makeInventory()
  const base = {
  profile: { name: 'Aarav Reddy', role: 'Operations Manager', email: 'aarav@company.com', phone: '+91 98765 43210' },
  business: { name: 'Reddy Industrial Services', industry: 'Field Services & Manufacturing', currency: 'USD ($)', timezone: 'Asia/Kolkata' },
  prefs: { supply: true, invoice: true, workforce: false },
  recovered: 0,
  seq: { po: 2290, gd: 5 },
  godowns: makeGodowns(),
  inventory,
  purchaseOrders: makePurchaseOrders(),
  stockHistory: seedHistory(inventory),
  alternatives: [
    { id: 'alt1', name: 'Delta Supply Co.', sku: 'STL-COIL-12', for: 'Steel Coil 1.2mm', match: 94, price: '-4%', lead: '5 days', unitCost: 403 },
    { id: 'alt2', name: 'Northstar Alloys', sku: 'STL-COIL-12', for: 'Steel Coil 1.2mm', match: 89, price: '+2%', lead: '7 days', unitCost: 428 },
    { id: 'alt3', name: 'GreenPoly Inc.', sku: 'PLS-ABS-25', for: 'ABS Pellets 25kg', match: 91, price: '-6%', lead: '6 days', unitCost: 60 },
  ],
  invoices: [
    { id: 'INV-3021', customer: 'Harbor Logistics', amount: 8400, due: 'Oct 28', age: 34, status: 'Overdue' },
    { id: 'INV-3034', customer: 'Brightway Retail', amount: 5250, due: 'Nov 03', age: 28, status: 'Overdue' },
    { id: 'INV-3046', customer: 'Kestrel Foods', amount: 12900, due: 'Nov 10', age: 21, status: 'Overdue' },
    { id: 'INV-2988', customer: 'Orbit Dental', amount: 14200, due: 'Aug 28', age: 95, status: 'Overdue' },
    { id: 'INV-3003', customer: 'Zenith Auto', amount: 9250, due: 'Sep 20', age: 73, status: 'Overdue' },
    { id: 'INV-3058', customer: 'Apex Builders', amount: 3780, due: 'Dec 05', age: 0, status: 'Pending' },
    { id: 'INV-3062', customer: 'Lumen Clinics', amount: 6120, due: 'Dec 09', age: 0, status: 'Pending' },
    { id: 'INV-3070', customer: 'Coastal Hotels', amount: 18400, due: 'Dec 15', age: 0, status: 'Pending' },
    { id: 'INV-3075', customer: 'Pioneer Labs', amount: 11200, due: 'Dec 20', age: 0, status: 'Pending' },
    { id: 'INV-2990', customer: 'Summit Realty', amount: 7300, due: 'Nov 12', age: 0, status: 'Paid' },
  ],
  bookings: [
    { id: 'b1', customer: 'Maya Fernandez', service: 'AC Installation', value: 1200, dropped: 'Step 3 of 4', t: ago(2880), status: 'Abandoned' },
    { id: 'b2', customer: 'Delta Cafe', service: 'Annual Maintenance', value: 2800, dropped: 'Payment', t: ago(4320), status: 'Abandoned' },
    { id: 'b3', customer: 'S. Kapoor', service: 'Electrical Audit', value: 640, dropped: 'Date selection', t: ago(7200), status: 'Abandoned' },
    { id: 'b4', customer: 'GreenLeaf Spa', service: 'Plumbing Repair', value: 950, dropped: 'Payment', t: ago(8640), status: 'Abandoned' },
  ],
  followUps: [
    { id: 'f1', text: 'Reminder emailed to Kestrel Foods (INV-3046)', t: ago(180) },
    { id: 'f2', text: 'Call scheduled with Harbor Logistics about quote Q-884', t: ago(120) },
    { id: 'f3', text: 'Missed follow-up: Orbit Dental, 6 days since last contact', t: ago(1500) },
    { id: 'f4', text: 'Brightway Retail promised payment by Dec 4', t: ago(3000) },
  ],
  employees: [
    { id: 'e1', name: 'Rahul Mehta', role: 'Senior Technician', skill: 'Mechanical', location: 'Hyderabad', base: 30, off: false },
    { id: 'e2', name: 'Priya Nair', role: 'HVAC Specialist', skill: 'HVAC', location: 'Kondapur', base: 20, off: false },
    { id: 'e3', name: 'Imran Sheikh', role: 'Electrician', skill: 'Electrical', location: 'Secunderabad', base: 30, off: false },
    { id: 'e4', name: 'Sneha Kulkarni', role: 'Technician', skill: 'Electrical', location: 'Begumpet', base: 15, off: false },
    { id: 'e5', name: 'David Lobo', role: 'Plumber', skill: 'Plumbing', location: 'Uppal', base: 10, off: false },
    { id: 'e6', name: 'Anita Rao', role: 'Network Engineer', skill: 'Networking', location: 'Madhapur', base: 0, off: true },
    { id: 'e7', name: 'Karthik Varma', role: 'Technician', skill: 'HVAC', location: 'Gachibowli', base: 25, off: false },
    { id: 'e8', name: 'Meera Joshi', role: 'Electrician', skill: 'Electrical', location: 'Madhapur', base: 20, off: false },
  ],
  jobs: [
    { id: 'j1', title: '#1041 Boiler service', skill: 'Mechanical', location: 'Hyderabad', load: 40, employee: 'e1', status: 'In progress' },
    { id: 'j2', title: '#1040 Panel upgrade', skill: 'Electrical', location: 'Secunderabad', load: 35, employee: 'e3', status: 'In progress' },
    { id: 'j3', title: '#1039 AC installation', skill: 'HVAC', location: 'Gachibowli', load: 35, employee: 'e7', status: 'In progress' },
    { id: 'j4', title: '#1042 Chiller repair', skill: 'HVAC', location: 'Kondapur', load: 40, employee: null, status: 'Pending' },
    { id: 'j5', title: '#1043 Generator check', skill: 'Electrical', location: 'Begumpet', load: 30, employee: null, status: 'Pending' },
    { id: 'j6', title: '#1044 Pipe replacement', skill: 'Plumbing', location: 'Uppal', load: 35, employee: null, status: 'Pending' },
    { id: 'j7', title: '#1038 Network cabling', skill: 'Networking', location: 'Madhapur', load: 30, employee: 'e6', status: 'Completed' },
    { id: 'j8', title: '#1037 Lighting retrofit', skill: 'Electrical', location: 'Madhapur', load: 25, employee: 'e8', status: 'Completed' },
  ],
  insights: [
    { id: 'i2', type: 'Opportunity', title: '{{m:38400}} recoverable from overdue invoices', body: '12 customers have a history of paying within 3 days of a reminder.', agent: 'RevenueRecover AI', priority: 'High', status: 'new' },
    { id: 'i4', type: 'Insight', title: 'Technician workload is uneven', body: 'Several technicians are above 80% utilisation while others are below 50%.', agent: 'FieldForce AI', priority: 'Medium', status: 'new' },
    { id: 'i5', type: 'Opportunity', title: '4 abandoned bookings are still warm', body: 'Bookings abandoned in the last 7 days have a 31% typical recovery rate.', agent: 'RevenueRecover AI', priority: 'Medium', status: 'new' },
    { id: 'i6', type: 'Recommendation', title: 'Assign chiller repair to Priya Nair', body: 'Best skill match (HVAC certified) and lowest travel distance.', agent: 'FieldForce AI', priority: 'Low', status: 'new' },
  ],
  notifications: [
    { id: 'n1', text: 'Supplier Orion Metals delayed PO-2271 by 6 days', t: ago(10), read: false },
    { id: 'n2', text: '3 invoices became overdue today', t: ago(95), read: false },
    { id: 'n3', text: 'Job #1042 needs assignment', t: ago(400), read: false },
  ],
  activities: [
    { id: 'a1', text: 'SupplyGuard flagged a steel coil shortage within 9 days', agent: 'SupplyGuard AI', t: ago(10) },
    { id: 'a2', text: 'RevenueRecover sent reminders for 14 overdue invoices', agent: 'RevenueRecover AI', t: ago(60) },
    { id: 'a3', text: 'FieldForce assigned Job #1041 to Rahul Mehta', agent: 'FieldForce AI', t: ago(120) },
    { id: 'a4', text: 'Quote Q-884 (Harbor Logistics) marked as follow-up due', agent: 'RevenueRecover AI', t: ago(1500) },
  ],
}
  const gen = planInsights({ ...base, insights: base.insights, alternatives: base.alternatives }).add
  return { ...base, insights: [...gen, ...base.insights] }
}
