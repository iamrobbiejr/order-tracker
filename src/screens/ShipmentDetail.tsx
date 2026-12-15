import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { repo } from '../data'
import { useSettings } from '../app/settings'
import { useSnapshot } from '../app/useSnapshot'
import { summariseOrders, summariseShipment } from '../domain/calc'
import { convert, formatMoney, parseMoney, parseRate, toInputString } from '../domain/money'
import { COST_LABELS, SHIPMENT_STATUSES, STATUS_LABELS, type CostKind, type ShipmentCost } from '../domain/types'
import { formatDate } from '../lib/platform'
import { BusyButton, Card, ConfirmSheet, CurrencyField, EmptyState, Header, Kv, Loading, Money, MoneyField, PayPill, SelectField, Sheet, StatusPill, TextField } from '../ui/components'
import { IconEdit, IconSearch } from '../ui/icons'
import { useSafe, useSave } from '../ui/toastContext'

export function ShipmentDetail() {
  const { id = '' } = useParams()
  const snap = useSnapshot()
  const navigate = useNavigate()
  const safe = useSafe()
  // n changes on every open, so the sheet always starts fresh but can still slide away when closed.
  const [costSheet, setCostSheet] = useState<{ cost?: ShipmentCost; n: number; open: boolean }>({ n: 0, open: false })
  const openCost = (cost?: ShipmentCost) => setCostSheet((s) => ({ cost, n: s.n + 1, open: true }))
  const [confirmDelete, setConfirmDelete] = useState(false)
  if (!snap) return (<><Header title="Shipment" back="/shipments" /><Loading /></>)
  const shipment = snap.shipments.find((s) => s.id === id)
  if (!shipment) return (<><Header title="Shipment" back="/shipments" /><main className="main"><EmptyState icon={<IconSearch />} title="Shipment not found" /></main></>)

  const summaries = summariseOrders(snap.orders, snap.adjustments, snap.allocations)
  const sum = summariseShipment(shipment, summaries, snap.shipmentCosts)
  const costs = snap.shipmentCosts.filter((c) => c.shipmentId === id)
  const clients = new Map(snap.clients.map((c) => [c.id, c]))
  const cur = shipment.currency
  const cartsTotal = sum.orders.filter((o) => o.order.status !== 'cancelled').reduce((s, o) => s + o.order.cartTotal, 0)

  return (
    <>
      <Header
        title={shipment.name}
        sub={`${shipment.platform} · ${formatDate(shipment.purchaseDate)}`}
        back="/shipments"
        action={<Link className="icon-btn" aria-label="Edit shipment" to={`/shipments/${id}/edit`}><IconEdit /></Link>}
      />
      <main className="main">
        <Card>
          <Kv label="Billed to clients"><Money amount={sum.billed} currency={cur} /></Kv>
          <Kv label="Shipment costs"><Money amount={-sum.costs} currency={cur} /></Kv>
          <Kv label="Profit" total><Money amount={sum.profit} currency={cur} className={sum.profit < 0 ? 'owed' : 'okc'} /></Kv>
          <Kv label="Still owed by clients"><Money amount={sum.stillOwed} currency={cur} className={sum.stillOwed > 0 ? 'owed' : ''} /></Kv>
          {sum.stillOwed > 0 && <p className="caption muted" style={{ marginTop: 6 }}>Profit includes money clients still owe.</p>}
        </Card>

        <Card className="stack">
          <SelectField
            label="Move the whole shipment to"
            value={shipment.status}
            onChange={(status) => safe(() => repo.setShipmentStatus(id, status), `All orders marked ${STATUS_LABELS[status]}`)}
            options={SHIPMENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
            hint="Updates every order, except ones you changed by hand or cancelled."
          />
        </Card>

        <div className="between">
          <h2 className="section-title">Client orders ({sum.orders.length})</h2>
        </div>
        {sum.orders.length === 0 && <p className="muted small" style={{ padding: '0 4px' }}>No orders yet. Add one for each client in this cart.</p>}
        {sum.orders.map((o) => (
          <Link key={o.order.id} to={`/orders/${o.order.id}`} className="card card-link">
            <div className="between">
              <strong className="ellipsis">{clients.get(o.order.clientId)?.name ?? 'Unknown client'}</strong>
              <Money amount={o.due} currency={cur} />
            </div>
            <div className="row wrap" style={{ marginTop: 6, gap: 6 }}>
              <StatusPill status={o.order.status} />
              {o.order.status !== 'cancelled' && <PayPill status={o.status} />}
              {o.balance > 0 && <span className="small">Owes <Money amount={o.balance} currency={cur} className="owed" /></span>}
            </div>
          </Link>
        ))}
        <Link to={`/orders/new?shipment=${id}`} className="btn btn-primary">+ Add a client's order</Link>

        <h2 className="section-title">Costs</h2>
        <Card>
          {costs.length === 0 && <p className="muted small">No costs yet. Add what you paid the store, storage and the courier.</p>}
          {costs.map((c) => (
            <button key={c.id} className="list-row row-btn" onClick={() => openCost(c)}>
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{COST_LABELS[c.kind]}</div>
                {c.currency !== cur && <div className="caption muted">{formatMoney(c.amount, c.currency)} at {c.rateToShipment}</div>}
                {c.note && <div className="caption muted">{c.note}</div>}
              </div>
              <Money amount={c.amountInShipmentCurrency} currency={cur} />
            </button>
          ))}
          <Kv label="Total costs" total><Money amount={sum.costs} currency={cur} /></Kv>
          <button className="btn btn-secondary" style={{ marginTop: 12 }} onClick={() => openCost()}>+ Add a cost</button>
          {cartsTotal > 0 && <p className="caption muted" style={{ marginTop: 8 }}>Clients' carts add up to {formatMoney(cartsTotal, cur)}. Enter what you really paid the store after coupons.</p>}
        </Card>

        {shipment.notes && <Card><div className="small muted">Notes</div><p>{shipment.notes}</p></Card>}

        <button className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>Delete shipment</button>
      </main>

      <CostSheet
        key={costSheet.n}
        open={costSheet.open}
        cost={costSheet.cost}
        shipmentId={id}
        shipmentCurrency={cur}
        suggestedStore={cartsTotal}
        onClose={() => setCostSheet((s) => ({ ...s, open: false }))}
      />
      <ConfirmSheet
        open={confirmDelete}
        title="Delete this shipment?"
        text={sum.orders.length ? 'This shipment still has orders. Delete those orders first.' : 'The shipment and its costs will be removed.'}
        confirmLabel="Delete"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          const ok = await safe(() => repo.deleteShipment(id).then(() => true), 'Shipment deleted')
          setConfirmDelete(false)
          if (ok) navigate('/shipments', { replace: true })
        }}
      />
    </>
  )
}

function CostSheet({ open, cost, shipmentId, shipmentCurrency, suggestedStore, onClose }: { open: boolean; cost?: ShipmentCost; shipmentId: string; shipmentCurrency: string; suggestedStore: number; onClose: () => void }) {
  const settings = useSettings()
  const { save: submit, busy } = useSave()
  const [kind, setKind] = useState<CostKind>(cost?.kind ?? 'store')
  const [amount, setAmount] = useState(cost ? toInputString(Math.abs(cost.amount)) : '')
  const [currency, setCurrency] = useState(cost?.currency ?? shipmentCurrency)
  const [rate, setRate] = useState(cost && cost.currency !== shipmentCurrency ? String(cost.rateToShipment) : '')
  const [note, setNote] = useState(cost?.note ?? '')
  const [error, setError] = useState('')
  const other = currency !== shipmentCurrency

  async function save() {
    const a = parseMoney(amount)
    const r = other ? parseRate(rate) : 1
    if (a === null || a <= 0) return setError('Enter an amount like 150 or 150.50.')
    if (!r) return setError(`Enter the rate: how many ${shipmentCurrency} one ${currency} is worth.`)
    const signed = kind === 'store_refund' ? -a : a
    const ok = await submit(async () => {
      await repo.saveCost({ ...(cost ?? {}), id: cost?.id, shipmentId, kind, amount: signed, currency, rateToShipment: r, amountInShipmentCurrency: convert(signed, r), note: note.trim() || undefined })
      return true
    }, 'Cost saved')
    if (ok) onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={cost ? 'Edit cost' : 'Add a cost'}>
      <SelectField label="Type" value={kind} onChange={setKind} options={(Object.keys(COST_LABELS) as CostKind[]).map((k) => ({ value: k, label: COST_LABELS[k] }))} />
      <CurrencyField label="Currency paid in" value={currency} onChange={setCurrency} favourites={settings.favouriteCurrencies} />
      <MoneyField label="Amount" currency={currency} value={amount} onChange={(v) => { setAmount(v); setError('') }} hint={kind === 'store' && suggestedStore && !other ? `Clients' carts total ${formatMoney(suggestedStore, shipmentCurrency)}` : undefined} />
      {other && <TextField label={`Rate: 1 ${currency} = ? ${shipmentCurrency}`} inputMode="decimal" value={rate} onChange={setRate} />}
      <TextField label="Note (optional)" value={note} onChange={setNote} placeholder="e.g. used SHEIN15 coupon" />
      {error && <p className="reveal small" role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
      <BusyButton type="button" busy={busy} onClick={save}>Save cost</BusyButton>
      {cost && <button className="btn btn-danger" disabled={busy} onClick={() => submit(() => repo.deleteCost(cost.id), 'Cost removed').then(onClose)}>Remove this cost</button>}
    </Sheet>
  )
}
