// Decides what to show before the app: setup, the iPhone install hint, the PIN lock, or the app.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { demoMode, repo, useLive } from '../data'
import { seedDemo } from '../data/demo'
import { isIos, isStandalone } from '../lib/platform'
import { Loading } from '../ui/components'
import { InstallGate } from '../screens/InstallGate'
import { Lock } from '../screens/Lock'
import { Setup } from '../screens/Setup'
import { SettingsContext } from './settings'

export function Gate({ children }: { children: ReactNode }) {
  const settings = useLive(async () => (await repo.getSettings()) ?? null)
  const [unlocked, setUnlocked] = useState(false)
  const [skipInstall, setSkipInstall] = useState(false)
  const hiddenAt = useRef<number | null>(null)

  useEffect(() => {
    if (demoMode && settings === null) void seedDemo()
  }, [settings])

  // Relock after the chosen time in the background.
  const relockMinutes = settings?.relockMinutes ?? 5
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
      } else if (hiddenAt.current !== null) {
        const away = Date.now() - hiddenAt.current
        hiddenAt.current = null
        if (away >= relockMinutes * 60_000) setUnlocked(false)
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [relockMinutes])

  if (settings === undefined) return <Loading />
  if (settings === null) {
    if (demoMode) return <Loading />
    if (isIos() && !isStandalone() && !skipInstall) return <InstallGate onContinue={() => setSkipInstall(true)} />
    return <Setup onDone={() => setUnlocked(true)} />
  }
  const needsPin = !demoMode && settings.pinHash !== ''
  if (needsPin && !unlocked) return <Lock settings={settings} onUnlock={() => setUnlocked(true)} />
  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>
}
