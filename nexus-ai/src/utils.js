export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// ---------- currency (driven by Settings → Business → Currency) ----------
export const CURRENCIES = [
  { label: 'USD ($)', code: 'USD', symbol: '$', locale: 'en-US' },
  { label: 'EUR (€)', code: 'EUR', symbol: '€', locale: 'de-DE' },
  { label: 'GBP (£)', code: 'GBP', symbol: '£', locale: 'en-GB' },
  { label: 'INR (₹)', code: 'INR', symbol: '₹', locale: 'en-IN' },
  { label: 'AED (د.إ)', code: 'AED', symbol: 'د.إ', locale: 'en-AE' },
  { label: 'JPY (¥)', code: 'JPY', symbol: '¥', locale: 'ja-JP' },
  { label: 'AUD (A$)', code: 'AUD', symbol: 'A$', locale: 'en-AU' },
  { label: 'CAD (C$)', code: 'CAD', symbol: 'C$', locale: 'en-CA' },
]
let cur = CURRENCIES[0]
const fmtCache = {}
// Called by AppProvider on every render so money() below always follows the saved setting.
export const setCurrency = (label) => { cur = CURRENCIES.find((c) => c.label === label) || CURRENCIES[0] }
export const currencySymbol = () => cur.symbol
export const money = (n) => {
  const v = Number(n) || 0
  const maxd = Math.abs(v) >= 1000 || Number.isInteger(v) || cur.code === 'JPY' ? 0 : 2
  const k = `${cur.code}-${maxd}`
  fmtCache[k] = fmtCache[k] || new Intl.NumberFormat(cur.locale, { style: 'currency', currency: cur.code, maximumFractionDigits: maxd, minimumFractionDigits: 0 })
  return fmtCache[k].format(v)
}
// Stored text (activities / notifications / insights) keeps money as {{m:123}} so a currency change updates old entries too.
export const mt = (n) => `{{m:${Number(n) || 0}}}`
export const fmtText = (t = '') => String(t).replace(/\{\{m:(-?[\d.]+)\}\}/g, (_, n) => money(Number(n)))

export const initials = (n = '') => n.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
export const stockStatus = (stock, reorder) => (stock < reorder * 0.4 ? 'Critical' : stock < reorder ? 'Low Stock' : 'In Stock')
export const today = () => new Date().toISOString().slice(0, 10)
export const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5)
export const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
export const fmtDay = (iso) => (iso ? new Date(String(iso).length > 10 ? iso : iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : '—')
export const fmtStamp = (iso) => new Date(iso).toLocaleString('en-US', { month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const timeAgo = (iso) => {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hr ago`
  const d = Math.floor(h / 24)
  return d === 1 ? 'Yesterday' : `${d} days ago`
}
