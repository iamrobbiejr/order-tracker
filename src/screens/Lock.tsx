import { useEffect, useState } from 'react'
import { repo } from '../data'
import type { Settings } from '../domain/types'
import { verifyPin } from '../lib/crypto'
import { buzz } from '../lib/feedback'
import { AppVersion, Sheet, TextField } from '../ui/components'
import { IconBackspace, IconLock } from '../ui/icons'

const FAILS_KEY = 'order-tracker:pin-fails'
interface Fails { count: number; until: number }
const readFails = (): Fails => {
  try {
    return JSON.parse(localStorage.getItem(FAILS_KEY) ?? '') as Fails
  } catch {
    return { count: 0, until: 0 }
  }
}
const writeFails = (f: Fails) => localStorage.setItem(FAILS_KEY, JSON.stringify(f))

/** 5 wrong PINs: wait 30 s, doubling each time, at most 5 minutes. Never wipes data. */
function lockoutMs(count: number): number {
  if (count < 5) return 0
  return Math.min(30_000 * 2 ** (count - 5), 300_000)
}

export function Lock({ settings, onUnlock }: { settings: Settings; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [msg, setMsg] = useState('')
  const [checking, setChecking] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [misses, setMisses] = useState(0)
  const [forgot, setForgot] = useState(false)
  const [erase, setErase] = useState('')
  const fails = readFails()
  const waitMs = Math.max(0, fails.until - now)

  useEffect(() => {
    if (waitMs <= 0) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [waitMs])

  async function check(value: string) {
    setChecking(true)
    const ok = await verifyPin(value, settings.pinHash, settings.pinSalt, settings.pinIterations)
    setChecking(false)
    if (ok) {
      writeFails({ count: 0, until: 0 })
      onUnlock()
      return
    }
    const count = readFails().count + 1
    writeFails({ count, until: Date.now() + lockoutMs(count) })
    setNow(Date.now())
    setPin('')
    setMisses((m) => m + 1)
    buzz('error')
    setMsg(count >= 5 ? 'Too many tries. Please wait.' : 'Wrong PIN. Try again.')
  }

  function press(d: string) {
    if (checking || waitMs > 0) return
    setMsg('')
    buzz('tap')
    const next = (pin + d).slice(0, 6)
    setPin(next)
    // PIN length is not stored (that would help a guesser), so check at 6 digits or when OK is tapped.
    if (next.length === 6) void check(next)
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ok', '0', 'del']
  return (
    <div className="lock">
      <AppVersion floating />
      <IconLock />
      <h1>{settings.businessName}</h1>
      <p>Enter your PIN</p>
      <div key={misses} className={`dots ${misses && !pin ? 'wrong' : ''} ${checking ? 'checking' : ''}`} role="img" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => <span key={i} className={`dot ${i < pin.length ? 'on' : ''}`} />)}
      </div>
      <p className="msg" role="alert">{waitMs > 0 ? `Too many tries. Wait ${Math.ceil(waitMs / 1000)} seconds.` : checking ? 'Checking…' : msg}</p>
      <div className="keypad">
        {keys.map((k) =>
          k === 'del' ? (
            <button key={k} className="key" aria-label="Delete" onClick={() => setPin(pin.slice(0, -1))}><IconBackspace /></button>
          ) : k === 'ok' ? (
            <button key={k} className="key" style={{ fontSize: 20 }} disabled={pin.length < 4 || checking || waitMs > 0} onClick={() => check(pin)}>OK</button>
          ) : (
            <button key={k} className="key" onClick={() => press(k)}>{k}</button>
          ),
        )}
      </div>
      <button className="link" onClick={() => setForgot(true)}>Forgot PIN?</button>
      <Sheet open={forgot} onClose={() => setForgot(false)} title="Forgot your PIN?">
        <p>There is no way to recover a PIN, because your data never leaves this phone.</p>
        <p className="notice coral">You can erase everything and start again. Then restore your last backup from Settings to get your records back.</p>
        <TextField label="Type ERASE to delete all data" value={erase} onChange={setErase} autoCapitalize="characters" />
        <button
          className="btn btn-danger"
          disabled={erase !== 'ERASE'}
          onClick={async () => {
            await repo.eraseAll()
            localStorage.removeItem(FAILS_KEY)
            location.reload()
          }}
        >
          Erase all data
        </button>
      </Sheet>
    </div>
  )
}
