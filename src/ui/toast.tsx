import { useCallback, useRef, useState, type ReactNode } from 'react'
import { buzz } from '../lib/feedback'
import { IconAlert, IconCheck } from './icons'
import { ToastContext, type ToastFn } from './toastContext'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'error'; n: number } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = useCallback<ToastFn>((message, kind = 'info') => {
    setToast((prev) => ({ message, kind, n: (prev?.n ?? 0) + 1 }))
    buzz(kind === 'error' ? 'error' : 'success')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), kind === 'error' ? 5000 : 2500)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {toast && <div key={toast.n} className={`toast ${toast.kind === 'error' ? 'error' : ''}`}>{toast.kind === 'error' ? <IconAlert /> : <IconCheck />}<span>{toast.message}</span></div>}
      </div>
    </ToastContext.Provider>
  )
}
