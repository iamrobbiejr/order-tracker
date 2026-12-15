// Small touches that confirm an action: vibration (Android) and jumping to the first form mistake.
import type { Dispatch, FormEvent, SetStateAction } from 'react'

/** A light buzz where the phone supports it. iPhone browsers ignore it. */
export function buzz(kind: 'tap' | 'success' | 'error') {
  try {
    navigator.vibrate?.(kind === 'tap' ? 8 : kind === 'success' ? [12, 40, 18] : [30, 50, 30])
  } catch {
    // Vibration is a nicety: never let it break an action.
  }
}

/** Scrolls to and focuses the first field with an error, after React has drawn the errors. */
export function showFirstError() {
  buzz('error')
  window.setTimeout(() => {
    const el = document.querySelector<HTMLElement>('[aria-invalid="true"]')
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    el?.focus({ preventScroll: true })
  }, 60)
}

/** Put on a form's onInput: a field's error disappears as soon as the user starts fixing it. */
export function clearErrorOnInput(setErrors: Dispatch<SetStateAction<Record<string, string>>>) {
  return (e: FormEvent<HTMLFormElement>) => {
    const name = (e.target as HTMLInputElement).name
    if (!name) return
    setErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }
}
