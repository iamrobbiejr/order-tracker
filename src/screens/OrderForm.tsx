import { useState } from 'react'
import type { Snapshot } from '../data'
import type { Order } from '../domain/types'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { repo } from '../data'
import { useSettings } from '../app/settings'
import { useSnapshot } from '../app/useSnapshot'
import { computeDiscount, computeFee } from '../domain/calc'
import { bpsToInput, parseMoney, parsePercent, toInputString } from '../domain/money'
import type { DiscountType } from '../domain/types'
import { formatDate } from '../lib/platform'
import { BusyButton, Card, CountMoney, EmptyState, Header, Kv, Loading, Money, MoneyField, Segmented, SelectField, TextArea, TextField } from '../ui/components'
import { IconBox, IconSearch } from '../ui/icons'
import { clearErrorOnInput, showFirstError } from '../lib/feedback'
import { useSave } from '../ui/toastContext'

export function OrderForm() {
  const { id } = useParams()
  const snap = useSnapshot()
  if (!snap) return (<><Header title="Order" back /><Loading /></>)
  const existing = id ? snap.orders.find((o) => o.id === id) : undefined
  if (id && !existing) return (<><Header title="Order" back /><main className="main"><EmptyState icon={<IconSearch />} title="Order not found" /></main></>)
  return <OrderFormInner key={id ?? 'new'} snap={snap} existing={existing} />
}

function OrderFormInner({ snap, existing }: { snap: Snapshot; existing?: Order }) {
  const id = existing?.id
  const [params] = useSearchParams()
  const location = useLocation()
  const settings = useSettings()
  const navigate = useNavigate()
  const { save: submit, busy } = useSave()

  // A new order defaults to the most recent shipment when none is given.
  const [shipmentId, setShipmentId] = useState(existing?.shipmentId ?? params.get('shipment') ?? snap.shipments[0]?.id ?? '')
  const [clientId, setClientId] = useState(existing?.clientId ?? params.get('client') ?? '')
  const [cart, setCart] = useState(existing ? toInputString(existing.cartTotal) : '')
  const [feePct, setFeePct] = useState(bpsToInput(existing?.feeBps ?? settings.defaultFeeBps))
  const [feeOverride, setFeeOverride] = useState<string | null>(existing?.feeOverridden ? toInputString(existing.feeAmount) : null)
  const [discountType, setDiscountType] = useState<DiscountType>(existing?.discountType ?? 'none')
  const [discountValue, setDiscountValue] = useState(
    existing?.discountType === 'flat' ? toInputString(existing.discountValue) : existing?.discountType === 'percent' ? bpsToInput(existing.discountValue) : '',
  )
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})

  if (snap.shipments.length === 0) {
    return (
      <>
        <Header title="New order" back />
        <main className="main"><EmptyState icon={<IconBox />} title="Create a shipment first" text="Every order belongs to a shipment (one store purchase)."><Link to="/shipments/new" className="btn btn-primary">Create a shipment</Link></EmptyState></main>
      </>
    )
  }

  const shipment = snap.shipments.find((s) => s.id === shipmentId)
  const cur = shipment?.currency ?? settings.baseCurrency
  const step = settings.roundingStep
  const cartC = parseMoney(cart || '0') ?? 0
  const feeBps = parsePercent(feePct || '0') ?? 0
  const autoFee = computeFee(cartC, feeBps, step)
  const feeC = feeOverride !== null ? (parseMoney(feeOverride || '0') ?? 0) : autoFee
  const dValue = discountType === 'flat' ? (parseMoney(discountValue || '0') ?? 0) : discountType === 'percent' ? (parsePercent(discountValue || '0') ?? 0) : 0
  const discountC = computeDiscount(cartC, feeC, discountType, dValue, step)
  const due = Math.max(0, cartC + feeC - discountC)
  const sameClientOrder = snap.orders.find((o) => o.shipmentId === shipmentId && o.clientId === clientId && o.id !== id)
  const returnPath = `${location.pathname}?shipment=${shipmentId}`

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!shipmentId) errs.shipment = 'Choose a shipment.'
    if (!clientId) errs.client = 'Choose a client.'
    if (sameClientOrder) errs.client = 'This client already has an order in this shipment. Edit that order instead.'
    if (parseMoney(cart) === null || cartC < 0) errs.cart = 'Enter the cart total, e.g. 1234.50.'
    if (parsePercent(feePct || '0') === null) errs.fee = 'Enter a percentage like 10.'
    if (feeOverride !== null && parseMoney(feeOverride) === null) errs.feeAmount = 'Enter the fee amount.'
    if (discountType !== 'none' && (discountType === 'flat' ? parseMoney(discountValue) : parsePercent(discountValue)) === null) errs.discount = 'Enter the discount.'
    setErrors(errs)
    if (Object.keys(errs).length) return showFirstError()
    const savedId = await submit(
      () =>
        repo.saveOrder({
          ...(existing ?? { status: shipment?.status ?? 'not_purchased', statusOverridden: false }),
          id: existing?.id,
          shipmentId,
          clientId,
          cartTotal: cartC,
          feeBps,
          feeAmount: feeC,
          feeOverridden: feeOverride !== null,
          discountType,
          discountValue: dValue,
          discountAmount: discountC,
          notes: notes.trim() || undefined,
        }),
      'Order saved',
    )
    if (savedId) navigate(`/orders/${savedId}`, { replace: true })
  }

  return (
    <>
      <Header title={existing ? 'Edit order' : 'New order'} back />
      <main className="main">
        <form className="stack" onSubmit={save} onInput={clearErrorOnInput(setErrors)} noValidate>
          <Card className="stack">
            <SelectField
              name="shipment"
              error={errors.shipment}
              label="Shipment"
              value={shipmentId}
              onChange={setShipmentId}
              options={[...(shipmentId ? [] : [{ value: '', label: 'Choose a shipment' }]), ...snap.shipments.map((s) => ({ value: s.id, label: `${s.name} (${formatDate(s.purchaseDate)})` }))]}
            />
            <SelectField
              name="client"
              error={errors.client}
              label="Client"
              value={clientId}
              onChange={setClientId}
              options={[{ value: '', label: snap.clients.length ? 'Choose a client' : 'No clients yet' }, ...snap.clients.map((c) => ({ value: c.id, label: c.name }))]}
            />
            {sameClientOrder && <Link to={`/orders/${sameClientOrder.id}`} className="small">Open their existing order</Link>}
            <Link to={`/clients/new?return=${encodeURIComponent(returnPath)}`} className="btn btn-ghost btn-small">+ New client</Link>
          </Card>

          <Card className="stack">
            <MoneyField name="cart" label="Client's cart total" currency={cur} value={cart} onChange={setCart} error={errors.cart} hint="The total of what they picked in the store cart." />
            <TextField name="fee" label="Your service fee" inputMode="decimal" suffix="%" value={feePct} onChange={setFeePct} error={errors.fee} />
            {feeOverride === null ? (
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setFeeOverride(toInputString(autoFee))}>Type the fee amount instead</button>
            ) : (
              <>
                <MoneyField name="feeAmount" label="Fee amount (set by hand)" currency={cur} value={feeOverride} onChange={setFeeOverride} error={errors.feeAmount} />
                {feeC !== autoFee && (
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setFeeOverride(null)}>
                    Recalculate fee ({toInputString(autoFee)})
                  </button>
                )}
              </>
            )}
            <Segmented label="Discount for the client" value={discountType} onChange={setDiscountType} options={[{ value: 'none', label: 'None' }, { value: 'flat', label: 'Amount' }, { value: 'percent', label: '%' }]} />
            {discountType === 'flat' && <MoneyField name="discount" label="Discount amount" currency={cur} value={discountValue} onChange={setDiscountValue} error={errors.discount} />}
            {discountType === 'percent' && <TextField name="discount" label="Discount" inputMode="decimal" suffix="%" value={discountValue} onChange={setDiscountValue} error={errors.discount} hint="Taken off the cart total plus your fee." />}
          </Card>

          <Card>
            <Kv label="Cart total"><Money amount={cartC} currency={cur} /></Kv>
            <Kv label={`Service fee${feeOverride === null ? ` (${feePct || 0}%)` : ''}`}><Money amount={feeC} currency={cur} /></Kv>
            {discountC > 0 && <Kv label="Discount"><Money amount={-discountC} currency={cur} /></Kv>}
            <Kv label="Client pays" total><CountMoney amount={due} currency={cur} /></Kv>
          </Card>

          <Card><TextArea label="Notes (optional)" value={notes} onChange={setNotes} hint="Sizes, colours, anything to remember" /></Card>
          <BusyButton busy={busy}>Save order</BusyButton>
        </form>
      </main>
    </>
  )
}
