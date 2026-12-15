import { useEffect, useState } from 'react'
import { demoMode, repo, setDemoMode } from '../data'
import { backupFileName, createBackup, inspectBackup, restoreBackup } from '../data/backup'
import { ordersCsv, paymentsCsv, shipmentsCsv } from '../data/csv'
import { useSettings } from '../app/settings'
import { isCurrencyCode } from '../domain/currency'
import { bpsToInput, parsePercent } from '../domain/money'
import { hashPin, verifyPin } from '../lib/crypto'
import { downloadFile, formatDate, isPersisted, requestPersistence, shareOrDownload } from '../lib/platform'
import { BusyButton, Card, ConfirmSheet, CurrencyField, GuideLink, Header, Segmented, Sheet, TextField } from '../ui/components'
import { InstallHelp } from '../ui/InstallCard'
import { useSafe, useToast } from '../ui/toastContext'
import { backupDue } from '../lib/format'

export function SettingsScreen() {
  const settings = useSettings()
  const safe = useSafe()
  const toast = useToast()
  const [name, setName] = useState(settings.businessName)
  const [fee, setFee] = useState(bpsToInput(settings.defaultFeeBps))
  const [favs, setFavs] = useState(settings.favouriteCurrencies.join(', '))
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [sheet, setSheet] = useState<null | 'pin' | 'backup' | 'restore' | 'erase' | 'base'>(null)
  const [pendingBase, setPendingBase] = useState(settings.baseCurrency)

  useEffect(() => {
    void isPersisted().then(setPersisted)
  }, [])

  const update = (patch: Parameters<typeof repo.updateSettings>[0], msg = 'Saved') => safe(() => repo.updateSettings(patch), msg)

  return (
    <>
      <Header title="Settings" sub={settings.businessName} />
      <main className="main">
        <Card className="stack">
          <h2 className="card-title">Need a hand?</h2>
          <p className="small muted">A short guide with pictures, from your first client to your monthly profit.</p>
          <GuideLink />
        </Card>

        <h2 className="section-title">Business</h2>
        <Card className="stack">
          <TextField label="Business name" value={name} onChange={setName} onBlur={() => name.trim() && name !== settings.businessName && update({ businessName: name.trim() })} hint="Shown at the top and on statements." />
          <TextField
            label="Default service fee"
            inputMode="decimal"
            suffix="%"
            value={fee}
            onChange={setFee}
            onBlur={() => {
              const bps = parsePercent(fee)
              if (bps === null) return toast('Enter a percentage like 10.', 'error')
              if (bps !== settings.defaultFeeBps) void update({ defaultFeeBps: bps })
            }}
            hint="Filled in on new orders. You can change it per order."
          />
          <Segmented
            label="Round fees and % discounts to the nearest"
            value={String(settings.roundingStep)}
            onChange={(v) => update({ roundingStep: Number(v) })}
            options={[{ value: '100', label: '1' }, { value: '500', label: '5' }, { value: '1000', label: '10' }]}
          />
        </Card>

        <h2 className="section-title">Currencies</h2>
        <Card className="stack">
          <CurrencyField label="Base currency for stats" value={settings.baseCurrency} onChange={(c) => { setPendingBase(c); setSheet('base') }} favourites={settings.favouriteCurrencies} />
          <TextField
            label="Favourite currencies"
            value={favs}
            onChange={setFavs}
            onBlur={() => {
              const list = Array.from(new Set(favs.toUpperCase().split(/[\s,]+/).filter(Boolean)))
              const bad = list.filter((c) => !isCurrencyCode(c))
              if (bad.length || !list.length) return toast(`Use 3-letter codes like USD, ZAR, ZWG. Check: ${bad.join(', ') || 'empty list'}`, 'error')
              setFavs(list.join(', '))
              void update({ favouriteCurrencies: list })
            }}
            hint="Shown first when choosing a currency. Separate with commas."
          />
        </Card>

        <h2 className="section-title">Security</h2>
        <Card className="stack">
          <Segmented
            label="Lock the app after this long in the background"
            value={String(settings.relockMinutes)}
            onChange={(v) => update({ relockMinutes: Number(v) })}
            options={[{ value: '0', label: 'At once' }, { value: '1', label: '1 min' }, { value: '5', label: '5 min' }, { value: '15', label: '15 min' }]}
          />
          {!demoMode && <button className="btn btn-secondary" onClick={() => setSheet('pin')}>Change PIN</button>}
          <p className="caption muted">The PIN locks the app. It does not encrypt the data on this phone.</p>
        </Card>

        <h2 className="section-title">Your data</h2>
        <Card className="stack">
          <p className={backupDue(settings.lastBackupAt, settings.backupIntervalDays) ? 'notice coral' : 'notice info'}>
            {settings.lastBackupAt ? `Last backup: ${formatDate(settings.lastBackupAt)}.` : 'You have not made a backup yet.'} Your records only live on this phone, so back up every {settings.backupIntervalDays} days.
          </p>
          <button className="btn btn-primary" onClick={() => setSheet('backup')}>Back up now</button>
          <button className="btn btn-secondary" onClick={() => setSheet('restore')}>Restore from a backup</button>
          <div className="between small">
            <span className="muted">Storage</span>
            <span>
              {persisted === null ? '…' : <span className={`pill ${persisted ? 'pill-ok' : 'pill-warn'}`}>{persisted ? 'Protected' : 'Not protected'}</span>}
              {persisted === false && <button className="btn btn-ghost btn-small" onClick={async () => setPersisted(await requestPersistence())}>Protect</button>}
            </span>
          </div>
        </Card>

        <Card className="stack">
          <h2 className="card-title">Export to a spreadsheet (CSV)</h2>
          <div className="chips">
            {(['orders', 'payments', 'shipments'] as const).map((k) => (
              <button
                key={k}
                className="chip"
                onClick={() =>
                  safe(async () => {
                    const s = await repo.snapshot()
                    const text = k === 'orders' ? ordersCsv(s) : k === 'payments' ? paymentsCsv(s, settings.baseCurrency) : shipmentsCsv(s)
                    downloadFile(`${k}-${new Date().toISOString().slice(0, 10)}.csv`, new Blob([text], { type: 'text/csv' }))
                  })
                }
              >
                {k[0].toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>
        </Card>

        <h2 className="section-title">Install the app</h2>
        <Card className="stack"><InstallHelp /></Card>

        <h2 className="section-title">Demo and reset</h2>
        <Card className="stack">
          <button
            className="btn btn-secondary"
            onClick={() => {
              setDemoMode(!demoMode)
              location.reload()
            }}
          >
            {demoMode ? 'Leave demo mode' : 'Try demo mode (sample data)'}
          </button>
          <p className="caption muted">Demo data is kept separately and never mixes with your real records.</p>
          <button className="btn btn-danger" onClick={() => setSheet('erase')}>{demoMode ? 'Reset demo data' : 'Erase all data'}</button>
        </Card>

        <Card className="stack small">
          <h2 className="card-title">About</h2>
          <p>Order Tracker v{__APP_VERSION__}. Free and open source (MIT).</p>
          <p className="muted">No sign-up, no tracking. Nothing you type leaves this phone.</p>
        </Card>
      </main>

      <ChangePinSheet open={sheet === 'pin'} onClose={() => setSheet(null)} />
      <BackupSheet open={sheet === 'backup'} onClose={() => setSheet(null)} />
      <RestoreSheet open={sheet === 'restore'} onClose={() => setSheet(null)} />
      <EraseSheet open={sheet === 'erase'} onClose={() => setSheet(null)} />
      <ConfirmSheet
        open={sheet === 'base'}
        title={`Change base currency to ${pendingBase}?`}
        text="Stats will be shown in the new currency. Payments already saved keep the amount they were converted to, so older months may mix currencies. Change this only if you really need to."
        confirmLabel="Change"
        onClose={() => setSheet(null)}
        onConfirm={async () => {
          await update({ baseCurrency: pendingBase }, `Base currency is now ${pendingBase}`)
          setSheet(null)
        }}
      />
    </>
  )
}

function ChangePinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings()
  const safe = useSafe()
  const [current, setCurrent] = useState('')
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6)
  return (
    <Sheet open={open} onClose={onClose} title="Change PIN">
      <TextField label="Current PIN" type="password" inputMode="numeric" value={current} onChange={(v) => setCurrent(digits(v))} />
      <TextField label="New PIN (4 to 6 numbers)" type="password" inputMode="numeric" value={pin} onChange={(v) => setPin(digits(v))} />
      <TextField label="New PIN again" type="password" inputMode="numeric" value={pin2} onChange={(v) => setPin2(digits(v))} error={error} />
      <BusyButton
        type="button"
        busy={busy}
        busyLabel="Saving…"
        className="btn-primary"
        onClick={async () => {
          if (!/^\d{4,6}$/.test(pin)) return setError('The new PIN must be 4 to 6 numbers.')
          if (pin !== pin2) return setError('The new PINs do not match.')
          setBusy(true)
          const ok = await verifyPin(current, settings.pinHash, settings.pinSalt, settings.pinIterations)
          if (!ok) {
            setBusy(false)
            return setError('The current PIN is wrong.')
          }
          const h = await hashPin(pin)
          await safe(() => repo.updateSettings({ pinHash: h.hash, pinSalt: h.salt, pinIterations: h.iterations }), 'PIN changed')
          setBusy(false)
          setCurrent(''); setPin(''); setPin2(''); setError('')
          onClose()
        }}
      >
        Change PIN
      </BusyButton>
    </Sheet>
  )
}

function BackupSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useSettings()
  const safe = useSafe()
  const [encrypt, setEncrypt] = useState(settings.backupEncrypted)
  const [photos, setPhotos] = useState(true)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title="Back up your data">
      <p className="small">Save the file somewhere safe: send it to yourself on WhatsApp, or save it to Google Drive.</p>
      <Segmented label="Protect the backup with a password?" value={encrypt ? 'yes' : 'no'} onChange={(v) => setEncrypt(v === 'yes')} options={[{ value: 'yes', label: 'Yes (recommended)' }, { value: 'no', label: 'No' }]} />
      {encrypt ? (
        <>
          <TextField label="Backup password" type="password" value={pw} onChange={setPw} hint="Not your PIN. Write it down: without it the backup cannot be opened." autoComplete="new-password" />
          <TextField label="Password again" type="password" value={pw2} onChange={setPw2} autoComplete="new-password" />
        </>
      ) : (
        <p className="notice coral">Without a password, anyone who gets the file can read your clients' names, phone numbers and photos.</p>
      )}
      <label className="check"><input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} /> Include photos (bigger file)</label>
      {error && <p className="small" style={{ color: 'var(--danger)', fontWeight: 600 }} role="alert">{error}</p>}
      <BusyButton
        type="button"
        busy={busy}
        busyLabel="Preparing…"
        className="btn-primary"
        onClick={async () => {
          if (encrypt && pw.length < 6) return setError('Use a password of at least 6 characters.')
          if (encrypt && pw !== pw2) return setError('The passwords do not match.')
          setError('')
          setBusy(true)
          await safe(async () => {
            const blob = await createBackup({ password: encrypt ? pw : undefined, includePhotos: photos })
            await shareOrDownload(backupFileName(settings.businessName, encrypt), blob, 'Order Tracker backup')
            await repo.updateSettings({ lastBackupAt: new Date().toISOString(), backupEncrypted: encrypt })
          }, 'Backup ready')
          setBusy(false)
          setPw(''); setPw2('')
          onClose()
        }}
      >
        Create backup
      </BusyButton>
    </Sheet>
  )
}

function RestoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [encrypted, setEncrypted] = useState(false)
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title="Restore from a backup">
      <p className="notice coral">Restoring replaces everything in the app with the backup. Make a backup of what you have now first if you might need it.</p>
      <label className="btn btn-secondary">
        {fileName || 'Choose backup file'}
        <input
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            setError('')
            try {
              const t = await f.text()
              setEncrypted(inspectBackup(t).encrypted)
              setText(t)
              setFileName(f.name)
            } catch (err) {
              setText(null)
              setError((err as Error).message)
            }
          }}
        />
      </label>
      {text && encrypted && <TextField label="Backup password" type="password" value={pw} onChange={setPw} />}
      {text && <TextField label="Type RESTORE to confirm" value={confirm} onChange={setConfirm} autoCapitalize="characters" />}
      {error && <p className="small" style={{ color: 'var(--danger)', fontWeight: 600 }} role="alert">{error}</p>}
      <BusyButton
        type="button"
        busy={busy}
        busyLabel="Restoring…"
        className="btn-danger"
        disabled={!text || confirm !== 'RESTORE'}
        onClick={async () => {
          if (!text) return
          setBusy(true)
          setError('')
          try {
            await restoreBackup(text, encrypted ? pw : undefined)
            location.reload()
          } catch (err) {
            setError((err as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        Replace my data with this backup
      </BusyButton>
      <p className="caption muted">After restoring, use the PIN that was set when the backup was made.</p>
    </Sheet>
  )
}

function EraseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('')
  return (
    <Sheet open={open} onClose={onClose} title={demoMode ? 'Reset demo data?' : 'Erase all data?'}>
      {!demoMode && <p className="notice coral">This deletes every client, order, payment and photo on this phone. It cannot be undone. Make a backup first.</p>}
      <TextField label="Type ERASE to confirm" value={text} onChange={setText} autoCapitalize="characters" />
      <button
        className="btn btn-danger"
        disabled={text !== 'ERASE'}
        onClick={async () => {
          await repo.eraseAll()
          location.reload()
        }}
      >
        Erase
      </button>
    </Sheet>
  )
}
