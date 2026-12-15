// Which browser is this, and how does the app get installed in it?
import { useSyncExternalStore } from 'react'
import { isIos, isStandalone } from './platform'

export const SUPPORTED_BROWSERS = ['Chrome', 'Safari', 'Edge', 'Firefox', 'Samsung Internet', 'Opera']

/** The browser's everyday name. On iPhone every browser has its own marker (CriOS, FxiOS, EdgiOS). */
export function browserName(ua: string = navigator.userAgent): string {
  if (/EdgiOS|EdgA|Edg\//.test(ua)) return 'Edge'
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet'
  if (/OPR\/|OPT\/|OPiOS/.test(ua)) return 'Opera'
  if (/FxiOS|Firefox\//.test(ua)) return 'Firefox'
  if (/CriOS|Chrome\//.test(ua)) return 'Chrome'
  if (/Safari\//.test(ua)) return 'Safari'
  return 'your browser'
}

/** Short install steps for a browser. `ios` and `ua` are parameters so this can be unit tested. */
export function installSteps(ua: string = navigator.userAgent, ios: boolean = isIos()): string[] {
  const name = browserName(ua)
  if (ios) {
    const share =
      name === 'Safari'
        ? 'Tap the Share button. If you do not see it, tap the ••• button first.'
        : name === 'Chrome'
          ? 'Tap the Share button next to the address bar.'
          : `Open the ${name === 'your browser' ? 'browser' : name} menu and tap Share.`
    return [share, 'Choose “Add to Home Screen”.', 'Open Orders from your Home Screen.']
  }
  if (/Android/.test(ua)) {
    return [`Open the ${name === 'your browser' ? 'browser' : name} menu.`, 'Choose “Install” or “Add to Home screen”.', 'Open Orders from your Home screen.']
  }
  if (name === 'Safari') return ['Open the File menu.', 'Choose “Add to Dock”.']
  if (name === 'Firefox') {
    return /Windows/.test(ua)
      ? ['Look for the web app button in the address bar (Firefox 143 or newer).', 'Choose “Add to taskbar”.']
      : ['Firefox cannot install web apps on this computer yet. The app works in a normal tab: bookmark it to find it again.']
  }
  return ['Click the install icon at the end of the address bar, or look for “Install” in the browser menu.']
}

// Chrome, Edge, Samsung Internet and Opera offer a real install button through this event.
interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let pending: InstallEvent | null = null
const listeners = new Set<() => void>()
const setPending = (e: InstallEvent | null) => {
  pending = e
  listeners.forEach((l) => l())
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    setPending(e as InstallEvent)
  })
  window.addEventListener('appinstalled', () => setPending(null))
}

export function useInstall() {
  const event = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => pending,
  )
  return {
    installed: isStandalone(),
    /** Only set when the browser can show its own install dialog. */
    install: event
      ? async () => {
          await event.prompt()
          await event.userChoice
          setPending(null) // a prompt can only be used once
        }
      : undefined,
  }
}
