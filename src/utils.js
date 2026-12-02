export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US')
export const initials = (n = '') => n.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
export const stockStatus = (stock, reorder) => (stock < reorder * 0.4 ? 'Critical' : stock < reorder ? 'Low Stock' : 'In Stock')
export const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
export const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
export const timeAgo = (iso) => {
  const m = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (m < 1) return 'Just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hr ago`
  const d = Math.floor(h / 24)
  return d === 1 ? 'Yesterday' : `${d} days ago`
}
