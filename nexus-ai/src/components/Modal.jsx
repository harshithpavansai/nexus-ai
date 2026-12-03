import { useEffect } from 'react'
import { X } from 'lucide-react'

const cls = 'mt-1.5 w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:border-blue-500 outline-none'
const lbl = 'text-sm font-medium text-slate-700'

const errCls = ' !border-rose-400'
export const Err = ({ children }) => (children ? <span role="alert" className="block mt-1 text-xs text-rose-600">{children}</span> : null)
export const Field = ({ label, error, hint, ...p }) => (
  <label className="block"><span className={lbl}>{label}</span><input {...p} aria-invalid={!!error} className={cls + (error ? errCls : '')} />
    {hint && !error && <span className="block mt-1 text-xs text-slate-400">{hint}</span>}<Err>{error}</Err></label>
)
export const SelectField = ({ label, options, error, ...p }) => (
  <label className="block"><span className={lbl}>{label}</span>
    <select {...p} aria-invalid={!!error} className={cls + (error ? errCls : '')}>
      {options.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select><Err>{error}</Err>
  </label>
)

export default function Modal({ title, onClose, children, footer }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-slate-900/50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-slate-100 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}
