// Reusable building blocks. Reuse these before writing new ones (see CLAUDE.md).
import { type ReactNode, useEffect, useId, useRef, useState, type InputHTMLAttributes } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { allCurrencies } from '../domain/currency'
import { formatMoney } from '../domain/money'
import { PAY_STATUS_LABELS, STATUS_LABELS, type OrderStatus, type PayStatus } from '../domain/types'
import { IconAlert, IconBack, IconChevron, IconPlus } from './icons'
import { useCountUp } from './useCountUp'

export function Header({ title, sub, back, action }: { title: string; sub?: string; back?: boolean | string; action?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="header">
      <div className="header-inner">
        {back && (
          <button className="icon-btn" aria-label="Back" onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))}>
            <IconBack />
          </button>
        )}
        <div className="grow">
          <h1>{title}</h1>
          {sub && <div className="sub ellipsis">{sub}</div>}
        </div>
        {action ?? <AppVersion />}
      </div>
    </header>
  )
}

/** The app's version, shown in the top right corner. `floating` pins it there on screens without a header. */
export function AppVersion({ floating }: { floating?: boolean }) {
  return <span className={`version ${floating ? 'floating' : ''}`} aria-label={`App version ${__APP_VERSION__}`}>v{__APP_VERSION__}</span>
}

/** Opens the user guide (public/guide.html) in its own tab, so the app stays unlocked behind it. */
export function GuideLink({ className = 'btn btn-secondary' }: { className?: string }) {
  return <a className={className} href={`${import.meta.env.BASE_URL}guide.html`} target="_blank" rel="noopener">How to use the app</a>
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}

export function LinkCard({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="card card-link">
      <div className="row">
        <div className="grow">{children}</div>
        <span className="muted"><IconChevron /></span>
      </div>
    </Link>
  )
}

export function Fab({ to, onClick, label }: { to?: string; onClick?: () => void; label: string }) {
  const navigate = useNavigate()
  return (
    <button className="fab" onClick={() => (to ? navigate(to) : onClick?.())}>
      <IconPlus /> {label}
    </button>
  )
}

export function Money({ amount, currency, className = '' }: { amount: number; currency: string; className?: string }) {
  return <span className={`money ${className}`}>{formatMoney(amount, currency)}</span>
}

/** A money figure that counts up when it appears or changes. For headline numbers only. */
export function CountMoney({ amount, currency }: { amount: number; currency: string }) {
  const shown = useCountUp(amount)
  return (
    <>
      <span aria-hidden="true" className="money">{formatMoney(shown, currency)}</span>
      <span className="sr-only">{formatMoney(amount, currency)}</span>
    </>
  )
}

/** Submit or action button that shows a spinner and blocks repeat taps while working. */
export function BusyButton({ busy, children, busyLabel = 'Saving…', className = 'btn-primary', disabled, onClick, type = 'submit' }: { busy: boolean; children: ReactNode; busyLabel?: string; className?: string; disabled?: boolean; onClick?: () => void; type?: 'submit' | 'button' }) {
  return (
    <button type={type} className={`btn ${className}`} disabled={disabled || busy} aria-busy={busy} onClick={onClick}>
      {busy ? (<><span className="spinner" aria-hidden="true" /> {busyLabel}</>) : children}
    </button>
  )
}

export function Kv({ label, children, total }: { label: ReactNode; children: ReactNode; total?: boolean }) {
  return (
    <div className={`kv ${total ? 'total' : ''}`}>
      <span className={total ? '' : 'muted'}>{label}</span>
      <span>{children}</span>
    </div>
  )
}

const STATUS_PILL: Record<OrderStatus, string> = {
  not_purchased: 'pill-grey',
  purchased: 'pill-teal',
  in_transit: 'pill-teal',
  in_storage: 'pill-warn',
  delivered: 'pill-ok',
  cancelled: 'pill-grey',
}
export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`pill ${STATUS_PILL[status]}`}>{STATUS_LABELS[status]}</span>
}
const PAY_PILL: Record<PayStatus, string> = { paid: 'pill-ok', part_paid: 'pill-warn', unpaid: 'pill-coral' }
export function PayPill({ status }: { status: PayStatus }) {
  return <span className={`pill ${PAY_PILL[status]}`}>{PAY_STATUS_LABELS[status]}</span>
}

export function EmptyState({ icon, title, text, children }: { icon: ReactNode; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="card empty">
      <div className="empty-icon">{icon}</div>
      <h2 className="card-title">{title}</h2>
      {text && <p className="muted">{text}</p>}
      {children}
    </div>
  )
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <div className="error" role="alert"><IconAlert /> {error}</div> : hint ? <div className="hint">{hint}</div> : null}
    </div>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string
  hint?: string
  error?: string
  value: string
  onChange: (value: string) => void
  prefix?: string
  suffix?: string
}

export function TextField({ label, hint, error, value, onChange, prefix, suffix, ...rest }: InputProps) {
  const id = useId()
  const input = (
    <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} {...rest} />
  )
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      {prefix || suffix ? (
        <div className={`input-affix ${suffix ? 'suffix' : ''}`}>
          {prefix && <span className="affix">{prefix}</span>}
          {input}
          {suffix && <span className="affix">{suffix}</span>}
        </div>
      ) : (
        input
      )}
    </Field>
  )
}

export function MoneyField(props: Omit<InputProps, 'prefix'> & { currency: string }) {
  const { currency, ...rest } = props
  return <TextField inputMode="decimal" autoComplete="off" placeholder="0.00" prefix={currency} {...rest} />
}

export function TextArea({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <textarea id={id} className="textarea" value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export function SelectField<T extends string>({ label, value, onChange, options, hint, error, name }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: string; error?: string; name?: string }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <select id={id} name={name} className="select" aria-invalid={error ? true : undefined} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </Field>
  )
}

export function CurrencyField({ label, value, onChange, favourites, hint }: { label: string; value: string; onChange: (v: string) => void; favourites: string[]; hint?: string }) {
  const [all] = useState(() => allCurrencies())
  const others = all.filter((c) => !favourites.includes(c))
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="chips" role="group" aria-label={`${label}: favourites`}>
        {favourites.map((c) => (
          <button type="button" key={c} className="chip" aria-pressed={value === c} onClick={() => onChange(c)}>{c}</button>
        ))}
      </div>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {!all.includes(value) && <option value={value}>{value}</option>}
        <optgroup label="Favourites">
          {favourites.map((c) => <option key={c} value={c}>{c}</option>)}
        </optgroup>
        <optgroup label="All currencies">
          {others.map((c) => <option key={c} value={c}>{c}</option>)}
        </optgroup>
      </select>
    </Field>
  )
}

export function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        <span className="seg-thumb" aria-hidden="true" style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${Math.max(0, options.findIndex((o) => o.value === value)) * 100}%)` }} />
        {options.map((o) => (
          <button type="button" key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  )
}

const SHEET_EXIT_MS = 180

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  // Stay on screen briefly after closing so the sheet can slide away.
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setPresent(false), SHEET_EXIT_MS)
      return () => window.clearTimeout(t)
    }
    const opener = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panel.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      opener?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!present) return null
  return (
    <div className={`sheet-backdrop ${open ? '' : 'closing'}`} onClick={onClose}>
      <div ref={panel} tabIndex={-1} style={{ outline: 'none' }} className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <h2 className="card-title">{title}</h2>
        {children}
      </div>
    </div>
  )
}

/** A confirmation sheet for destructive or important actions. */
export function ConfirmSheet({ open, title, text, confirmLabel, danger, onConfirm, onClose }: { open: boolean; title: string; text: ReactNode; confirmLabel: string; danger?: boolean; onConfirm: () => void | Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="muted">{text}</div>
      <div className="btn-row">
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <BusyButton
          type="button"
          busy={busy}
          busyLabel="Working…"
          className={danger ? 'btn-danger' : 'btn-primary'}
          onClick={async () => {
            setBusy(true)
            try {
              await onConfirm()
            } finally {
              setBusy(false)
            }
          }}
        >
          {confirmLabel}
        </BusyButton>
      </div>
    </Sheet>
  )
}

export function Loading() {
  return (
    <main className="main" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="skeleton" aria-hidden="true"><div /><div /><div /></div>
    </main>
  )
}
