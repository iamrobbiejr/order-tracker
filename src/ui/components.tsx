// Reusable building blocks. Reuse these before writing new ones (see CLAUDE.md).
import { type ReactNode, useEffect, useId, useState, type InputHTMLAttributes } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { allCurrencies } from '../domain/currency'
import { formatMoney } from '../domain/money'
import { PAY_STATUS_LABELS, STATUS_LABELS, type OrderStatus, type PayStatus } from '../domain/types'
import { IconBack, IconChevron, IconPlus } from './icons'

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
        {action}
      </div>
    </header>
  )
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

export function EmptyState({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="card empty">
      <div className="emoji" aria-hidden="true">{emoji}</div>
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
      {error ? <div className="error" role="alert">{error}</div> : hint ? <div className="hint">{hint}</div> : null}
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

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: string }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value as T)}>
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
        {options.map((o) => (
          <button type="button" key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
        ))}
      </div>
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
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
        <button
          className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
          disabled={busy}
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
        </button>
      </div>
    </Sheet>
  )
}

export function Loading() {
  return <p className="muted" style={{ textAlign: 'center', padding: 32 }}>Loading…</p>
}
