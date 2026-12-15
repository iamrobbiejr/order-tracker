import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { repo } from '../data'
import { planCreditUse } from '../app/credit'
import { useSettings } from '../app/settings'
import { buildStatement } from '../app/statement'
import { useSnapshot } from '../app/useSnapshot'
import { clientCredit, summariseOrders } from '../domain/calc'
import { formatMoney } from '../domain/money'
import { formatDate, shareText } from '../lib/platform'
import { Card, ConfirmSheet, EmptyState, Header, Kv, Loading, Money, PayPill, StatusPill } from '../ui/components'
import { IconEdit, IconSearch, IconShare } from '../ui/icons'
import { useSafe } from '../ui/toastContext'

export function ClientDetail() {
  const { id = '' } = useParams()
  const settings = useSettings()
  const snap = useSnapshot()
  const safe = useSafe()
  const [confirmCredit, setConfirmCredit] = useState(false)
  if (!snap) return (<><Header title="Client" back="/clients" /><Loading /></>)
  const client = snap.clients.find((c) => c.id === id)
  if (!client) return (<><Header title="Client" back="/clients" /><main className="main"><EmptyState icon={<IconSearch />} title="Client not found" /></main></>)

  const shipments = new Map(snap.shipments.map((s) => [s.id, s]))
  const all = summariseOrders(snap.orders, snap.adjustments, snap.allocations)
  const orders = all
    .filter((o) => o.order.clientId === id)
    .sort((a, b) => (shipments.get(b.order.shipmentId)?.purchaseDate ?? '').localeCompare(shipments.get(a.order.shipmentId)?.purchaseDate ?? ''))
  const payments = snap.payments.filter((p) => p.clientId === id)
  const credit = clientCredit(payments, snap.allocations)
  const positiveCredit = Object.entries(credit).filter(([, a]) => a > 0)
  const totals: Record<string, { due: number; paid: number; owed: number }> = {}
  for (const o of orders) {
    const cur = shipments.get(o.order.shipmentId)?.currency ?? ''
    const t = (totals[cur] ??= { due: 0, paid: 0, owed: 0 })
    t.due += o.due
    t.paid += o.paid
    t.owed += Math.max(0, o.balance)
  }
  const creditPlan = positiveCredit.length ? planCreditUse(id, snap.payments, snap.allocations, all, snap.shipments, settings.baseCurrency) : []

  const share = () => shareText(buildStatement(settings.businessName, client, orders, snap.shipments, payments, snap.allocations), client.phone)

  return (
    <>
      <Header title={client.name} sub={client.phone} back="/clients" action={<Link className="icon-btn" aria-label="Edit client" to={`/clients/${id}/edit`}><IconEdit /></Link>} />
      <main className="main">
        <Card>
          {Object.keys(totals).length === 0 && <p className="muted">No orders yet.</p>}
          {Object.entries(totals).map(([cur, t]) => (
            <div key={cur} className="stack" style={{ gap: 0 }}>
              <Kv label="Total of orders"><Money amount={t.due} currency={cur} /></Kv>
              <Kv label="Paid"><Money amount={t.paid} currency={cur} /></Kv>
              <Kv label="Still owed" total><Money amount={t.owed} currency={cur} className={t.owed > 0 ? 'owed' : 'okc'} /></Kv>
            </div>
          ))}
          {positiveCredit.length > 0 && (
            <p className="notice info" style={{ marginTop: 12 }}>
              Credit with you: <strong>{positiveCredit.map(([c, a]) => formatMoney(a, c)).join(' + ')}</strong>
            </p>
          )}
          {Object.entries(credit).filter(([, a]) => a < 0).map(([c, a]) => (
            <p key={c} className="notice" style={{ marginTop: 12 }}>Refunded more than received in {c}: {formatMoney(-a, c)}. Check the payments below.</p>
          ))}
        </Card>

        <div className="btn-row">
          <Link to={`/payments/new?client=${id}`} className="btn btn-primary">Record payment</Link>
          <button className="btn btn-secondary" onClick={share}><IconShare /> Statement</button>
        </div>
        {creditPlan.length > 0 && (
          <button className="btn btn-secondary" onClick={() => setConfirmCredit(true)}>Use credit on unpaid orders</button>
        )}

        <div className="between">
          <h2 className="section-title">Orders</h2>
          <Link to={`/orders/new?client=${id}`} className="small" style={{ fontWeight: 700 }}>+ New order</Link>
        </div>
        {orders.map((o) => {
          const s = shipments.get(o.order.shipmentId)
          const cur = s?.currency ?? ''
          return (
            <Link key={o.order.id} to={`/orders/${o.order.id}`} className="card card-link">
              <div className="between"><strong className="ellipsis">{s?.name}</strong><Money amount={o.due} currency={cur} /></div>
              <div className="row wrap" style={{ marginTop: 6, gap: 6 }}>
                <StatusPill status={o.order.status} />
                {o.order.status !== 'cancelled' && <PayPill status={o.status} />}
                {o.balance > 0 && <span className="small">Owes <Money amount={o.balance} currency={cur} className="owed" /></span>}
              </div>
            </Link>
          )
        })}

        <h2 className="section-title">Payments</h2>
        <Card>
          {payments.length === 0 && <p className="muted small">No payments yet.</p>}
          {payments.map((p) => (
            <Link key={p.id} to={`/payments/${p.id}/edit`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{p.amountReceived < 0 ? 'Refund' : 'Payment'} · {p.method}</div>
                <div className="caption muted">{formatDate(p.date)}{p.note ? ` · ${p.note}` : ''}</div>
              </div>
              <Money amount={p.amountReceived} currency={p.currencyReceived} className={p.amountReceived < 0 ? 'owed' : 'okc'} />
            </Link>
          ))}
        </Card>
        {client.notes && <Card><div className="small muted">Notes</div><p style={{ whiteSpace: 'pre-wrap' }}>{client.notes}</p></Card>}
      </main>
      <ConfirmSheet
        open={confirmCredit}
        title="Use credit on unpaid orders?"
        text={`This moves ${client.name}'s credit onto their unpaid orders, oldest first. No money changes hands, so Money in stays the same.`}
        confirmLabel="Use credit"
        onClose={() => setConfirmCredit(false)}
        onConfirm={async () => {
          await safe(() => repo.addAllocations(creditPlan), 'Credit applied')
          setConfirmCredit(false)
        }}
      />
    </>
  )
}
