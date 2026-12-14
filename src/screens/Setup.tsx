import { useState } from 'react'
import { repo, setDemoMode } from '../data'
import { SCHEMA_VERSION } from '../data/db'
import { DEFAULT_FAVOURITES, currencyFromLocale } from '../domain/currency'
import type { Settings } from '../domain/types'
import { hashPin } from '../lib/crypto'
import { requestPersistence } from '../lib/platform'
import { TextField } from '../ui/components'

export function Setup({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Please enter your business name.'
    if (!/^\d{4,6}$/.test(pin)) errs.pin = 'Your PIN must be 4 to 6 numbers.'
    else if (pin !== pin2) errs.pin2 = 'The two PINs do not match.'
    setErrors(errs)
    if (Object.keys(errs).length) return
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
      await repo.saveSettings(settings)
      onDone()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="welcome">
      <div className="welcome-top">
        <h1>Welcome 👋</h1>
        <p style={{ marginTop: 8, opacity: 0.9 }}>Track clients, orders and payments. Free, private, works offline.</p>
      </div>
      <div className="welcome-body">
        <form className="card stack" onSubmit={submit} noValidate>
          <TextField label="Business name" value={name} onChange={setName} error={errors.name} autoComplete="organization" placeholder="e.g. Tari's Shein Orders" />
          <TextField label="Choose a PIN (4 to 6 numbers)" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(v) => setPin(v.replace(/\D/g, ''))} error={errors.pin} autoComplete="new-password" />
          <TextField label="Type the PIN again" type="password" inputMode="numeric" maxLength={6} value={pin2} onChange={(v) => setPin2(v.replace(/\D/g, ''))} error={errors.pin2} autoComplete="new-password" />
          <p className="notice">There is no way to recover a forgotten PIN. Keep backups (Settings) so you never lose your records.</p>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Setting up…' : 'Start'}</button>
        </form>
        <div className="card stack">
          <p className="small muted">🔒 Your data stays on this phone. No sign-up, no tracking. The PIN locks the app; it does not encrypt the data.</p>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setDemoMode(true)
              location.reload()
            }}
          >
            Just looking? Try the demo
          </button>
        </div>
      </div>
    </div>
  )
}
