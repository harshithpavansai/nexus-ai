import { stockStatus } from '../utils'
const ago = (m) => new Date(Date.now() - m * 60000).toISOString()
export const OTHER_STOCK_VALUE = 2200000 // value of other warehouse stock not listed individually

export const suppliers = [
  { name: 'Orion Metals', category: 'Metals', onTime: 71, quality: 92, status: 'Delayed' },
  { name: 'Delta Supply Co.', category: 'Fasteners', onTime: 96, quality: 95, status: 'Good' },
  { name: 'VoltEdge Electricals', category: 'Electrical', onTime: 88, quality: 90, status: 'Good' },
  { name: 'PolyChem Ltd.', category: 'Plastics', onTime: 64, quality: 85, status: 'Critical' },
  { name: 'PackWise', category: 'Packaging', onTime: 93, quality: 94, status: 'Good' },
]
export const risks = [
  { name: 'Single-supplier dependency', value: 78, tone: 'red' }, { name: 'Lead-time volatility', value: 62, tone: 'amber' },
  { name: 'Price fluctuation', value: 45, tone: 'violet' }, { name: 'Logistics disruption', value: 33, tone: 'blue' },
]
export const PERIODS = {
  today: { label: 'Today', compare: 'vs yesterday', labels: ['8am', '10am', '12pm', '2pm', '4pm', '6pm'], recovered: [1.2, 2.8, 3.4, 4.1, 3.6, 2.9], outstanding: [96, 95, 94, 93, 92, 91], delta: { inv: '+0.4%', pend: '-0.8%', emp: '+1', risk: '+1' } },
  week: { label: 'Last 7 Days', compare: 'vs prior 7 days', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], recovered: [3, 5, 4, 7, 6, 3, 4], outstanding: [98, 97, 95, 94, 93, 92, 91], delta: { inv: '+2.1%', pend: '-3.4%', emp: '+2', risk: '+2' } },
  month: { label: 'Last 30 Days', compare: 'vs prior 30 days', labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'], recovered: [9, 12, 11, 15], outstanding: [104, 99, 95, 91], delta: { inv: '+6.2%', pend: '-9.8%', emp: '+4', risk: '-1' } },
}

const inv = (sku, item, category, supplier, unitCost, stock, reorder, days) =>
  ({ sku, item, category, supplier, unitCost, stock, reorder, days, status: stockStatus(stock, reorder) })

export const makeSeed = () => ({
  profile: { name: 'Aarav Reddy', role: 'Operations Manager', email: 'aarav@company.com', phone: '+91 98765 43210' },
  business: { name: 'Reddy Industrial Services', industry: 'Field Services & Manufacturing', currency: 'USD ($)', timezone: 'Asia/Kolkata' },
  prefs: { supply: true, invoice: true, workforce: false },
  recovered: 0,
  inventory: [
    inv('STL-COIL-12', 'Steel Coil 1.2mm', 'Metals', 'Orion Metals', 420, 120, 400, 9),
    inv('ELC-CBL-08', 'Copper Cable 8mm', 'Electrical', 'VoltEdge Electricals', 85, 260, 500, 14),
    inv('FST-BLT-M10', 'Hex Bolt M10', 'Fasteners', 'Delta Supply Co.', 0.4, 1800, 4000, 12),
    inv('PLS-ABS-25', 'ABS Pellets 25kg', 'Plastics', 'PolyChem Ltd.', 64, 45, 150, 6),
    inv('PKG-BOX-L', 'Shipping Box L', 'Packaging', 'PackWise', 1.2, 900, 1500, 18),
    inv('STL-PLT-05', 'Steel Plate 5mm', 'Metals', 'Orion Metals', 510, 640, 500, 31),
    inv('ELC-SWT-16', 'Circuit Breaker 16A', 'Electrical', 'VoltEdge Electricals', 22, 980, 600, 40),
    inv('PLS-PVC-10', 'PVC Pipe 10ft', 'Plastics', 'PolyChem Ltd.', 9, 1400, 800, 36),
  ],
  orders: [
    { po: 'PO-2271', supplier: 'Orion Metals', sku: 'STL-COIL-12', item: 'Steel Coil 1.2mm', qty: 300, due: 'Nov 24', delay: '6 days', status: 'Critical' },
    { po: 'PO-2275', supplier: 'PolyChem Ltd.', sku: 'PLS-ABS-25', item: 'ABS Pellets 25kg', qty: 120, due: 'Nov 27', delay: '4 days', status: 'Delayed' },
    { po: 'PO-2280', supplier: 'VoltEdge Electricals', sku: 'ELC-CBL-08', item: 'Copper Cable 8mm', qty: 400, due: 'Nov 29', delay: '2 days', status: 'Delayed' },
    { po: 'PO-2284', supplier: 'PackWise', sku: 'PKG-BOX-L', item: 'Shipping Box L', qty: 1000, due: 'Dec 06', delay: '—', status: 'On track' },
  ],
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
    { id: 'i1', type: 'Alert', title: 'Steel coil stock will run out in 9 days', body: 'Burn rate is 38% above forecast and Orion Metals is delayed by 6 days.', agent: 'SupplyGuard AI', priority: 'High', status: 'new' },
    { id: 'i2', type: 'Opportunity', title: '$38.4K recoverable from overdue invoices', body: '12 customers have a history of paying within 3 days of a reminder.', agent: 'RevenueRecover AI', priority: 'High', status: 'new' },
    { id: 'i3', type: 'Recommendation', title: 'Switch 20% of fasteners to Delta Supply', body: 'Lower cost per unit (-7%) and 96% on-time delivery over the last 6 months.', agent: 'SupplyGuard AI', priority: 'Medium', status: 'new' },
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
})
