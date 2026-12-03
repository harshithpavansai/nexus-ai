import { NavLink } from 'react-router-dom'
import { useApp } from '../../AppContext'
import { initials } from '../../utils'
import { LayoutDashboard, Truck, Receipt, Users, Sparkles, Settings, Hexagon, X } from 'lucide-react'

export const nav = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/supplyguard', label: 'SupplyGuard AI', icon: Truck },
  { to: '/revenue', label: 'RevenueRecover AI', icon: Receipt },
  { to: '/fieldforce', label: 'FieldForce AI', icon: Users },
  { to: '/insights', label: 'AI Insights', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ open, onClose }) {
  const { profile } = useApp()
  return (
    <>
      {open && <div className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-slate-300 flex flex-col transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 grid place-items-center text-white"><Hexagon size={20} /></div>
            <span className="text-white font-bold tracking-wide text-lg">NEXUS AI</span>
          </div>
          <button className="lg:hidden" onClick={onClose}><X size={18} /></button>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={onClose}
              className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white' : 'hover:bg-white/5 hover:text-white'}`}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5">
            <div className="h-9 w-9 rounded-full bg-violet-600 grid place-items-center text-white text-sm font-semibold">{initials(profile.name)}</div>
            <div className="min-w-0">
              <p className="text-sm text-white font-medium truncate">{profile.name}</p>
              <p className="text-xs text-slate-400 truncate">{profile.role}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
