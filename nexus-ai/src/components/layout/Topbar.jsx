import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Menu, Search, Bell, ChevronDown, User, Settings, LogOut, Check } from 'lucide-react'
import { useApp } from '../../AppContext'
import { initials, money, timeAgo, fmtText } from '../../utils'

export default function Topbar({ onMenu }) {
  const { employees, invoices, inventory, godowns, purchaseOrders, insights, notifications, unread, markRead, markAllRead, clearNotifications, profile } = useApp()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [panel, setPanel] = useState(null) // 'search' | 'bell' | 'menu'
  const ref = useRef(null)

  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && setPanel(null)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    const has = (...f) => f.some((x) => String(x).toLowerCase().includes(t))
    return [
      { label: 'Employees', to: '/fieldforce', items: employees.filter((e) => has(e.name, e.role, e.skill)).map((e) => ({ key: e.id, title: e.name, sub: `${e.role} · ${e.status}` })) },
      { label: 'Invoices', to: '/revenue', items: invoices.filter((i) => has(i.id, i.customer)).map((i) => ({ key: i.id, title: `${i.id} · ${i.customer}`, sub: `${money(i.amount)} · ${i.status}` })) },
      { label: 'Inventory', to: '/supplyguard?tab=inventory', items: inventory.filter((i) => has(i.sku, i.item, i.supplier)).map((i) => ({ key: i.sku, title: i.item, sub: `${i.sku} · ${i.status}` })) },
      { label: 'Godowns', to: '/supplyguard?tab=godowns', items: godowns.filter((g) => has(g.name, g.code, g.location, g.manager)).map((g) => ({ key: g.id, title: g.name, sub: `${g.code} · ${g.location}` })) },
      { label: 'Purchase Orders', to: '/supplyguard?tab=orders', items: purchaseOrders.filter((o) => has(o.po, o.supplier, o.item)).map((o) => ({ key: o.po, title: `${o.po} · ${o.item}`, sub: `${o.supplier} · ${o.status}` })) },
      { label: 'Alerts', to: '/insights', items: [
        ...insights.filter((i) => (i.status === 'new' || i.status === 'approved') && has(fmtText(i.title), i.agent)).map((i) => ({ key: i.id, title: fmtText(i.title), sub: i.agent })),
        ...notifications.filter((n) => has(fmtText(n.text))).map((n) => ({ key: n.id, title: fmtText(n.text), sub: timeAgo(n.t) })),
      ] },
    ].map((g) => ({ ...g, items: g.items.slice(0, 4) })).filter((g) => g.items.length)
  }, [q, employees, invoices, inventory, godowns, purchaseOrders, insights, notifications])

  const go = (to) => { navigate(to); setQ(''); setPanel(null) }
  const toggle = (name) => setPanel(panel === name ? null : name)

  return (
    <header ref={ref} className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center gap-3">
      <button className="lg:hidden p-2 -ml-2" onClick={onMenu}><Menu size={20} /></button>
      <div className="relative flex-1 max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => { setQ(e.target.value); setPanel('search') }} onFocus={() => setPanel('search')}
          placeholder="Search employees, invoices, inventory, alerts…"
          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-100 border border-transparent focus:bg-white focus:border-blue-500 outline-none" />
        {panel === 'search' && q.trim() && (
          <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-slate-200 p-2 max-h-96 overflow-y-auto">
            {groups.length === 0 && <p className="px-3 py-4 text-sm text-slate-500 text-center">No results for “{q}”</p>}
            {groups.map((g) => (
              <div key={g.label}>
                <p className="px-3 pt-2 pb-1 text-xs font-semibold text-slate-400 uppercase">{g.label}</p>
                {g.items.map((i) => (
                  <button key={i.key} onClick={() => go(g.to)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50">
                    <p className="text-sm text-slate-800 truncate">{i.title}</p><p className="text-xs text-slate-500">{i.sub}</p>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <div className="relative">
          <button onClick={() => toggle('bell')} className="relative p-2 rounded-lg hover:bg-slate-100">
            <Bell size={19} />
            {unread > 0 && <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-violet-600 text-white text-[10px] font-semibold grid place-items-center">{unread}</span>}
          </button>
          {panel === 'bell' && (
            <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg border border-slate-200">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <p className="font-semibold text-sm">Notifications</p>
                <div className="flex gap-3 text-xs font-medium">
                  <button disabled={!unread} onClick={markAllRead} className="text-blue-600 disabled:text-slate-300">Mark all read</button>
                  <button disabled={!notifications.length} onClick={clearNotifications} className="text-rose-600 disabled:text-slate-300">Clear all</button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 && <p className="px-4 py-8 text-sm text-center text-slate-500">You’re all caught up</p>}
                {notifications.map((n) => (
                  <div key={n.id} className={`flex gap-3 px-4 py-3 border-b border-slate-50 ${n.read ? '' : 'bg-violet-50/50'}`}>
                    <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${n.read ? 'bg-slate-300' : 'bg-violet-600'}`} />
                    <div className="flex-1 min-w-0"><p className="text-sm text-slate-800">{fmtText(n.text)}</p><p className="text-xs text-slate-400 mt-0.5">{timeAgo(n.t)}</p></div>
                    {!n.read && <button title="Mark as read" onClick={() => markRead(n.id)} className="text-slate-400 hover:text-blue-600 self-start"><Check size={16} /></button>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="relative">
          <button onClick={() => toggle('menu')} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100">
            <div className="h-8 w-8 rounded-full bg-violet-600 grid place-items-center text-white text-xs font-semibold">{initials(profile.name)}</div>
            <ChevronDown size={14} className="hidden sm:block text-slate-500" />
          </button>
          {panel === 'menu' && (
            <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-slate-200 p-1.5 text-sm">
              <Link to="/settings" onClick={() => setPanel(null)} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50"><User size={15} />Profile</Link>
              <Link to="/settings" onClick={() => setPanel(null)} className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50"><Settings size={15} />Settings</Link>
              <button className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 text-left"><LogOut size={15} />Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
