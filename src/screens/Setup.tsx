import { useState } from 'react'
import { repo, setDemoMode } from '../data'
import { SCHEMA_VERSION } from '../data/db'
import { DEFAULT_FAVOURITES, currencyFromLocale } from '../domain/currency'
import type { Settings } from '../domain/types'
import { hashPin } from '../lib/crypto'
import { requestPersistence } from '../lib/platform'
import { clearErrorOnInput, showFirstError } from '../lib/feedback'
import { AppVersion, BusyButton, GuideLink, TextField } from '../ui/components'
import { BrowserList } from '../ui/InstallCard'
import { IconLock } from '../ui/icons'
import { useToast } from '../ui/toastContext'

export function Setup({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Please enter your business name.'
    if (!/^\d{4,6}$/.test(pin)) errs.pin = 'Your PIN must be 4 to 6 numbers.'
    else if (pin !== pin2) errs.pin2 = 'The two PINs do not match.'
    setErrors(errs)
    if (Object.keys(errs).length) return showFirstError()
    setBusy(true)
    try {
      const h = await hashPin(pin)
      const stamp = new Date().toISOString()
      const base = currencyFromLocale(navigator.language)
      const settings: Settings = {
        id: 'settings',
        businessName: name.trim(),
        pinHash: h.hash,
        pinSalt: h.salt,
        pinIterations: h.iterations,
        baseCurrency: base,
        favouriteCurrencies: Array.from(new Set([base, ...DEFAULT_FAVOURITES])),
        defaultFeeBps: 1000,
        roundingStep: 100,
        relockMinutes: 5,
        backupIntervalDays: 14,
        backupEncrypted: true,
        schemaVersion: SCHEMA_VERSION,
        createdAt: stamp,
        updatedAt: stamp,
      }
      const persisted = await requestPersistence()
      if (!persisted) settings.backupIntervalDays = 7
      onDone() // unlock first, so the PIN screen does not flash once settings exist
      await repo.saveSettings(settings)
      toast('All set. Welcome!')
    } catch {
      toast('Could not save on this device. Check that private browsing is off.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="welcome">
      <AppVersion floating />
      <div className="welcome-top">
        <h1>Welcome</h1>
        <p style={{ marginTop: 8, opacity: 0.9 }}>Track clients, orders and payments. Free, private, works offline.</p>
      </div>
      <div className="welcome-body">
        <form className="card stack" onSubmit={submit} onInput={clearErrorOnInput(setErrors)} noValidate>
          <TextField name="name" label="Business name" value={name} onChange={setName} error={errors.name} autoComplete="organization" placeholder="e.g. Tari's Shein Orders" />
          <TextField name="pin" label="Choose a PIN (4 to 6 numbers)" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(v) => setPin(v.replace(/\D/g, ''))} error={errors.pin} autoComplete="new-password" />
          <TextField name="pin2" label="Type the PIN again" type="password" inputMode="numeric" maxLength={6} value={pin2} onChange={(v) => setPin2(v.replace(/\D/g, ''))} error={errors.pin2} hint={pin.length >= 4 && pin === pin2 ? 'The PINs match.' : undefined} autoComplete="new-password" />
          <p className="notice">There is no way to recover a forgotten PIN. Keep backups (Settings) so you never lose your records.</p>
          <BusyButton busy={busy} busyLabel="Setting up…">Start</BusyButton>
        </form>
        <div className="card stack">
          <p className="small muted link-row"><IconLock /><span>Your data stays on this device. No sign-up, no tracking. The PIN locks the app; it does not encrypt the data.</span></p>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setDemoMode(true)
              location.reload()
            }}
          >
            Just looking? Try the demo
          </button>
          <GuideLink className="btn btn-ghost" />
        </div>
        <div className="stack" style={{ textAlign: 'center' }}>
          <p className="small muted">Works in</p>
          <BrowserList />
        </div>
      </div>
    </div>
  )
}
