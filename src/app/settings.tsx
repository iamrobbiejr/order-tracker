import { createContext, useContext } from 'react'
import type { Settings } from '../domain/types'

export const SettingsContext = createContext<Settings | null>(null)

/** Current settings. Only used inside the unlocked app, where settings always exist. */
export function useSettings(): Settings {
  const s = useContext(SettingsContext)
  if (!s) throw new Error('Settings are not loaded')
  return s
}
