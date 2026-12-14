import { createContext, useCallback, useContext } from 'react'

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
