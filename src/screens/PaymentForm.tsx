import { useState } from 'react'
import type { Snapshot } from '../data'
import type { Payment } from '../domain/types'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { repo } from '../data'
import { openOrdersFor } from '../app/credit'
import { useSettings } from '../app/settings'
import { useSnapshot } from '../app/useSnapshot'
import { autoAllocate, makeAllocation, type DraftAllocation } from '../domain/allocate'
import { summariseOrders } from '../domain/calc'
import { convert, formatMoney, parseMoney, parseRate, toInputString } from '../domain/money'
import { formatDate, today } from '../lib/platform'
import { BusyButton, Card, ConfirmSheet, CurrencyField, EmptyState, Header, Kv, Loading, Money, MoneyField, Segmented, SelectField, TextField } from '../ui/components'
import { IconSearch } from '../ui/icons'
import { clearErrorOnInput, showFirstError } from '../lib/feedback'
import { useSafe, useSave } from '../ui/toastContext'

const METHODS = ['Cash', 'Bank transfer', 'Mobile money', 'Other']

export function PaymentForm() {
  const { id } = useParams()
  const snap = useSnapshot()
  if (!snap) return (<><Header title="Payment" back /><Loading /></>)
  const existing = id ? snap.payments.find((p) => p.id === id) : undefined
  if (id && !existing) return (<><Header title="Payment" back /><main className="main"><EmptyState icon={<IconSearch />} title="Payment not found" /></main></>)
  return <PaymentFormInner key={id ?? 'new'} snap={snap} existing={existing} />
}

function initialAllocations(snap: Snapshot, existing?: Payment) {
  const inputs: Record<string, string> = {}
  const rates: Record<string, string> = {}
  if (!existing) return { inputs, rates }
  for (const a of snap.allocations.filter((x) => x.paymentId === existing.id)) {
    inputs[a.orderId] = toInputString(a.amountInPaymentCurrency)
    const cur = snap.shipments.find((s) => s.id === snap.orders.find((o) => o.id === a.orderId)?.shipmentId)?.currency
    if (cur && a.rate !== 1) rates[cur] = String(a.rate)
  }
  return { inputs, rates }
}

function PaymentFormInner({ snap, existing }: { snap: Snapshot; existing?: Payment }) {
  const id = existing?.id
  const [params] = useSearchParams()
  const settings = useSettings()
  const navigate = useNavigate()
  const safe = useSafe()
  const { save: submit, busy } = useSave()
  const base = settings.baseCurrency
  const focusOrder = params.get('order')
  const focusCurrency = snap.shipments.find((s) => s.id === snap.orders.find((o) => o.id === focusOrder)?.shipmentId)?.currency
  const [initial] = useState(() => initialAllocations(snap, existing))

  const [clientId, setClientId] = useState(existing?.clientId ?? params.get('client') ?? '')
  const [kind, setKind] = useState<'payment' | 'refund'>(existing && existing.amountReceived < 0 ? 'refund' : 'payment')
  const [date, setDate] = useState(existing?.date ?? today())
  const [amount, setAmount] = useState(existing ? toInputString(Math.abs(existing.amountReceived)) : '')
  const [currency, setCurrency] = useState(existing?.currencyReceived ?? focusCurrency ?? base)
  const [rateToBase, setRateToBase] = useState(existing?.rateToBase ? String(existing.rateToBase) : '')
  const [method, setMethod] = useState(existing?.method ?? 'Cash')
  const [note, setNote] = useState(existing?.note ?? '')
  const [manual, setManual] = useState(!!existing)
  const [allocInputs, setAllocInputs] = useState<Record<string, string>>(initial.inputs)
  const [rates, setRates] = useState<Record<string, string>>(initial.rates)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Balances without this payment's own allocations, so editing shows the real room left.
  const otherAllocs = snap.allocations.filter((a) => a.paymentId !== id)
  const summaries = summariseOrders(snap.orders, snap.adjustments, otherAllocs)
  const open = clientId ? openOrdersFor(clientId, summaries, snap.shipments) : []
  if (focusOrder) for (const o of open) if (o.orderId === focusOrder) o.sortKey = '0'
  const orderInfo = new Map(snap.orders.map((o) => [o.id, { order: o, shipment: snap.shipments.find((s) => s.id === o.shipmentId) }]))

  const amountC = parseMoney(amount || '0') ?? 0
  const needsBaseRate = currency !== base
  const baseRate = needsBaseRate ? parseRate(rateToBase) : 1
  const otherCurrencies = Array.from(new Set(open.map((o) => o.currency).filter((c) => c !== currency)))
  const rateFor = (orderCurrency: string): number | undefined => {
    if (orderCurrency === currency) return 1
    const typed = rates[orderCurrency]
    if (typed !== undefined && typed !== '') return parseRate(typed) ?? undefined
    if (orderCurrency === base && baseRate) return baseRate
    if (currency === base) {
      const s = open.map((o) => orderInfo.get(o.orderId)?.shipment).find((x) => x?.currency === orderCurrency && x.rateToBase)
      if (s?.rateToBase) return Number((1 / s.rateToBase).toFixed(6))
    }
    return undefined
  }
  const rateMap = Object.fromEntries(otherCurrencies.map((c) => [c, rateFor(c)]))

  let draft: DraftAllocation[] = []
  if (kind === 'payment') {
    if (!manual) {
      draft = autoAllocate(amountC, currency, open, rateMap).allocations
    } else {
      for (const o of open) {
        const a = parseMoney(allocInputs[o.orderId] || '0') ?? 0
        const r = rateFor(o.currency)
        if (a > 0 && r) draft.push(makeAllocation(o.orderId, a, r, o.balance))
      }
    }
  }
  const allocated = draft.reduce((s, a) => s + a.amountInPaymentCurrency, 0)
  const leftover = amountC - allocated
  const inputValue = (orderId: string) => (manual ? (allocInputs[orderId] ?? '') : toInputString(draft.find((a) => a.orderId === orderId)?.amountInPaymentCurrency ?? 0))

  function editAlloc(orderId: string, v: string) {
    if (!manual) {
      setAllocInputs(Object.fromEntries(open.map((o) => [o.orderId, inputValue(o.orderId)])))
      setManual(true)
    }
    setAllocInputs((prev) => ({ ...prev, [orderId]: v }))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!clientId) errs.client = 'Choose a client.'
    if (parseMoney(amount) === null || amountC <= 0) errs.amount = 'Enter the amount, e.g. 150.'
    if (needsBaseRate && !baseRate) errs.rate = `Enter how many ${base} one ${currency} is worth.`
    if (kind === 'payment') {
      if (allocated > amountC) errs.alloc = `You split more than was paid. Lower the amounts by ${formatMoney(allocated - amountC, currency)}.`
      for (const o of open) {
        const a = parseMoney(inputValue(o.orderId) || '0')
        if (a === null) errs.alloc = 'Check the amounts for each order.'
        if (a && a > 0 && !rateFor(o.currency)) errs.alloc = `Enter the rate from ${currency} to ${o.currency}.`
      }
    }
    setErrors(errs)
    if (Object.keys(errs).length) return showFirstError()
    const signed = kind === 'refund' ? -amountC : amountC
    const ok = await submit(
      () =>
        repo.savePayment(
          {
            ...(existing ?? {}),
            id: existing?.id,
            clientId,
            date,
            amountReceived: signed,
            currencyReceived: currency,
            rateToBase: needsBaseRate ? (baseRate ?? undefined) : undefined,
            amountInBase: needsBaseRate ? convert(signed, baseRate ?? 1) : signed,
            method,
            note: note.trim() || undefined,
          },
          draft,
        ),
      kind === 'refund' ? 'Refund saved' : 'Payment saved',
    )
    if (ok) navigate(-1)
  }

  return (
    <>
      <Header title={existing ? 'Edit payment' : kind === 'refund' ? 'Record refund' : 'Record payment'} back />
      <main className="main">
        <form className="stack" onSubmit={save} onInput={clearErrorOnInput(setErrors)} noValidate>
          <Card className="stack">
            <SelectField name="client" error={errors.client} label="Client" value={clientId} onChange={(v) => { setClientId(v); setManual(false); setAllocInputs({}) }} options={[{ value: '', label: 'Choose a client' }, ...snap.clients.map((c) => ({ value: c.id, label: c.name }))]} />
            <Segmented label="Type" value={kind} onChange={setKind} options={[{ value: 'payment', label: 'Money received' }, { value: 'refund', label: 'Refund given' }]} />
            <CurrencyField label="Currency" value={currency} onChange={(c) => { setCurrency(c); setManual(false) }} favourites={settings.favouriteCurrencies} />
            <MoneyField name="amount" label={kind === 'refund' ? 'Amount refunded' : 'Amount received'} currency={currency} value={amount} onChange={setAmount} error={errors.amount} />
            {needsBaseRate && (
              <TextField name="rate" label={`Rate: 1 ${currency} = ? ${base}`} inputMode="decimal" value={rateToBase} onChange={setRateToBase} error={errors.rate} hint={baseRate && amountC ? `= ${formatMoney(convert(amountC, baseRate), base)}. The rate is saved with this payment.` : 'The rate you really used. It is saved with this payment.'} />
            )}
            <TextField label="Date" type="date" value={date} onChange={setDate} />
            <SelectField label="Paid by" value={method} onChange={setMethod} options={(METHODS.includes(method) ? METHODS : [...METHODS, method]).map((m) => ({ value: m, label: m }))} />
            <TextField label="Note (optional)" value={note} onChange={setNote} />
          </Card>

          {kind === 'payment' && clientId && (
            <Card className="stack">
              <div className="between">
                <h2 className="card-title">Which orders does it pay?</h2>
                {manual && <button type="button" className="btn btn-ghost btn-small" onClick={() => setManual(false)}>Auto</button>}
              </div>
              {open.length === 0 && <p className="small muted">This client has no unpaid orders. The money will be kept as their credit.</p>}
              {otherCurrencies.map((c) => (
                <TextField key={c} label={`Rate: 1 ${currency} = ? ${c}`} inputMode="decimal" value={rates[c] ?? (rateMap[c] ? String(rateMap[c]) : '')} onChange={(v) => setRates((r) => ({ ...r, [c]: v }))} hint={`Needed to pay ${c} orders with ${currency}.`} />
              ))}
              {open.map((o) => {
                const info = orderInfo.get(o.orderId)
                const a = draft.find((d) => d.orderId === o.orderId)
                return (
                  <div key={o.orderId} className="stack" style={{ gap: 4 }}>
                    <MoneyField
                      label={`${info?.shipment?.name ?? 'Order'} · owes ${formatMoney(o.balance, o.currency)}`}
                      currency={currency}
                      value={inputValue(o.orderId)}
                      onChange={(v) => editAlloc(o.orderId, v)}
                      hint={info?.shipment ? `${formatDate(info.shipment.purchaseDate)}${a && o.currency !== currency ? ` · = ${formatMoney(a.amountInOrderCurrency, o.currency)}` : ''}` : undefined}
                    />
                  </div>
                )
              })}
              {errors.alloc && <p className="small reveal" style={{ color: 'var(--danger)', fontWeight: 600 }} role="alert">{errors.alloc}</p>}
              <div>
                <Kv label="Put on orders"><Money amount={allocated} currency={currency} /></Kv>
                <Kv label="Kept as credit" total><Money amount={Math.max(0, leftover)} currency={currency} /></Kv>
              </div>
            </Card>
          )}
          {kind === 'refund' && <p className="notice info">A refund lowers the client's credit and your Money in. To refund a cancelled order, use “Cancel this order” on the order instead.</p>}

          <BusyButton busy={busy}>Save</BusyButton>
          {existing && <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>Delete this {kind}</button>}
        </form>
      </main>
      <ConfirmSheet
        open={confirmDelete}
        title={`Delete this ${kind}?`}
        text="Balances will go back to what they were before it was recorded."
        confirmLabel="Delete"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await safe(() => repo.deletePayment(id ?? ''), 'Deleted')
          setConfirmDelete(false)
          navigate(-1)
        }}
      />
    </>
  )
}
