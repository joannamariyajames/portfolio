import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

type Kind = 'success' | 'error'
interface Toast { id: number; kind: Kind; text: string }

const ToastContext = createContext<(kind: Kind, text: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), [])
  const push = useCallback((kind: Kind, text: string) => {
    const id = ++nextId
    setToasts((all) => [...all.slice(-3), { id, kind, text }])
    // Errors stay until dismissed.
    if (kind === 'success') window.setTimeout(() => dismiss(id), 5000)
  }, [dismiss])

  const render = (kind: Kind) => toasts.filter((t) => t.kind === kind).map((t) => (
    <div key={t.id} className={`toast toast--${t.kind}`}>
      {t.kind === 'success' ? <CircleCheck aria-hidden size={20} /> : <CircleAlert aria-hidden size={20} />}
      <p>{t.text}</p>
      <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss message"><X aria-hidden size={16} /></button>
    </div>
  ))

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts">
        <div role="status">{render('success')}</div>
        <div role="alert">{render('error')}</div>
      </div>
    </ToastContext.Provider>
  )
}
