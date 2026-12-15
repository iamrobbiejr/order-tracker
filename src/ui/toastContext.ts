import { createContext, useCallback, useContext, useRef, useState } from 'react'

export type ToastFn = (message: string, kind?: 'info' | 'error') => void
export const ToastContext = createContext<ToastFn>(() => {})

export const useToast = () => useContext(ToastContext)

/** Runs an action and shows a friendly error if it fails. */
export function useSafe() {
  const toast = useToast()
  return useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      try {
        const r = await fn()
        if (success) toast(success)
        return r
      } catch (e) {
        toast((e as Error).message || 'Something went wrong. Please try again.', 'error')
        return undefined
      }
    },
    [toast],
  )
}

/** Like useSafe, plus a busy flag for BusyButton. Ignores repeat taps so nothing is saved twice. */
export function useSave() {
  const safe = useSafe()
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const save = useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      if (running.current) return undefined
      running.current = true
      setBusy(true)
      try {
        return await safe(fn, success)
      } finally {
        running.current = false
        setBusy(false)
      }
    },
    [safe],
  )
  return { save, busy }
}
