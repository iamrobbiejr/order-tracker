import { useCallback, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ToastFn } from './toastContext'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'error' } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = useCallback<ToastFn>((message, kind = 'info') => {
    setToast({ message, kind })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), kind === 'error' ? 5000 : 2500)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {toast && <div className={`toast ${toast.kind === 'error' ? 'error' : ''}`}>{toast.message}</div>}
      </div>
    </ToastContext.Provider>
  )
}
