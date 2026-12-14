import { Link } from 'react-router-dom'
import { useSnapshot } from '../app/useSnapshot'
import { useSettings } from '../app/settings'
import { computeStats, summariseOrders, summariseShipment } from '../domain/calc'
import { formatMoney } from '../domain/money'
import { backupDue } from '../lib/format'
import { formatDate, today } from '../lib/platform'
import { EmptyState, Header, LinkCard, Loading, Money, StatusPill } from '../ui/components'

export function Home() {
  const settings = useSettings()
  const snap = useSnapshot()
  if (!snap) return (<><Header title={settings.businessName} /><Loading /></>)
  const base = settings.baseCurrency
  const stats = computeStats({ baseCurrency: base, shipments: snap.shipments, orders: snap.orders, adjustments: snap.adjustments, allocations: snap.allocations, costs: snap.shipmentCosts, payments: snap.payments })
  const month = today().slice(0, 7)
  const thisMonth = stats.months.find((m) => m.key === month) ?? { moneyIn: 0, billed: 0, profit: 0 }
  const summaries = summariseOrders(snap.orders, snap.adjustments, snap.allocations)
  const waiting = snap.orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length
  const empty = snap.clients.length === 0 && snap.shipments.length === 0

  return (
    <>
      <Header title={settings.businessName} sub="Home" />
      <main className="main">
        {backupDue(settings.lastBackupAt, settings.backupIntervalDays) && !empty && (
          <Link to="/settings" className="notice coral" style={{ textDecoration: 'none', fontWeight: 600 }}>
            💾 Time for a backup. Your records only live on this phone. Tap to back up now.
          </Link>
        )}
        {empty ? (
          <EmptyState emoji="🛍️" title="Let's get started" text="Add your first client, then create a shipment for your next store order.">
            <Link to="/clients/new" className="btn btn-primary">Add a client</Link>
            <Link to="/shipments/new" className="btn btn-secondary">Create a shipment</Link>
          </EmptyState>
        ) : (
          <>
            <Link to="/owed" className="card hero card-link">
              <div className="muted small">Still owed to you</div>
              <div className="big-money">{formatMoney(stats.stillOwed, base)}</div>
              <div className="small" style={{ marginTop: 8, fontWeight: 700 }}>See who owes me ›</div>
            </Link>
            <div className="stat-grid">
              <div className="stat"><div className="label">Money in this month</div><div className="value">{formatMoney(thisMonth.moneyIn, base)}</div></div>
              <div className="stat"><div className="label">Profit this month</div><div className="value">{formatMoney(thisMonth.profit, base)}</div></div>
              <div className="stat"><div className="label">Billed this month</div><div className="value">{formatMoney(thisMonth.billed, base)}</div></div>
              <div className="stat"><div className="label">Orders on the way</div><div className="value">{waiting}</div></div>
            </div>
            <div className="between">
              <h2 className="section-title">Recent shipments</h2>
              <Link to="/shipments" className="small" style={{ fontWeight: 700 }}>See all</Link>
            </div>
            {snap.shipments.length === 0 && <EmptyState emoji="📦" title="No shipments yet"><Link to="/shipments/new" className="btn btn-primary">Create a shipment</Link></EmptyState>}
            {snap.shipments.slice(0, 3).map((s) => {
              const sum = summariseShipment(s, summaries, snap.shipmentCosts)
              return (
                <LinkCard key={s.id} to={`/shipments/${s.id}`}>
                  <div className="between"><strong className="ellipsis">{s.name}</strong><StatusPill status={s.status} /></div>
                  <div className="small muted">{s.platform} · {formatDate(s.purchaseDate)} · {sum.activeOrders} orders</div>
                  {sum.stillOwed > 0 && <div className="small">Still owed <Money className="owed" amount={sum.stillOwed} currency={s.currency} /></div>}
                </LinkCard>
              )
            })}
          </>
        )}
      </main>
    </>
  )
}
