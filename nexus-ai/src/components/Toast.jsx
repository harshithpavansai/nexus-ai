import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'
import { uid } from '../utils'

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)

const styles = { success: [CheckCircle2, 'text-emerald-600'], error: [AlertTriangle, 'text-rose-600'], info: [Info, 'text-blue-600'] }

export function ToastProvider({ children }) {
  const [list, setList] = useState([])
  const dismiss = (id) => setList((l) => l.filter((t) => t.id !== id))
  const toast = useCallback((message, type = 'success') => {
    const id = uid('t')
    setList((l) => [...l, { id, message, type }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 3500)
  }, [])
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[60] space-y-2 sm:w-80">
        {list.map((t) => {
          const [Icon, color] = styles[t.type]
          return (
            <div key={t.id} className="flex items-start gap-3 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5">
              <Icon size={18} className={`${color} mt-0.5 shrink-0`} />
              <p className="text-sm text-slate-800 flex-1">{t.message}</p>
              <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-600"><X size={16} /></button>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}
