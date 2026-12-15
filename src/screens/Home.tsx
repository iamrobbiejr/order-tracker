import { Link } from 'react-router-dom'
import { useSnapshot } from '../app/useSnapshot'
import { useSettings } from '../app/settings'
import { computeStats, summariseOrders, summariseShipment } from '../domain/calc'
import { backupDue } from '../lib/format'
import { formatDate, today } from '../lib/platform'
import { CountMoney, EmptyState, GuideLink, Header, LinkCard, Loading, Money, StatusPill } from '../ui/components'
import { InstallOffer } from '../ui/InstallCard'
import { IconBag, IconBox, IconSave } from '../ui/icons'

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
          <Link to="/settings" className="notice coral card-link link-row" style={{ display: 'flex', fontWeight: 600 }}>
            <IconSave /><span>Time for a backup. Your records only live on this device. Tap to back up now.</span>
          </Link>
        )}
        {empty ? (
          <EmptyState icon={<IconBag />} title="Let's get started" text="Add your first client, then create a shipment for your next store order.">
            <Link to="/clients/new" className="btn btn-primary">Add a client</Link>
            <Link to="/shipments/new" className="btn btn-secondary">Create a shipment</Link>
            <GuideLink className="btn btn-ghost" />
          </EmptyState>
        ) : (
          <>
            <Link to="/owed" className="card hero card-link">
              <div className="muted small">Still owed to you</div>
              <div className="big-money"><CountMoney amount={stats.stillOwed} currency={base} /></div>
              <div className="small" style={{ marginTop: 8, fontWeight: 700 }}>See who owes me ›</div>
            </Link>
            <div className="stat-grid">
              <div className="stat"><div className="label">Money in this month</div><div className="value"><CountMoney amount={thisMonth.moneyIn} currency={base} /></div></div>
              <div className="stat"><div className="label">Profit this month</div><div className="value"><CountMoney amount={thisMonth.profit} currency={base} /></div></div>
              <div className="stat"><div className="label">Billed this month</div><div className="value"><CountMoney amount={thisMonth.billed} currency={base} /></div></div>
              <div className="stat"><div className="label">Orders on the way</div><div className="value">{waiting}</div></div>
            </div>
            <InstallOffer />
            <div className="between">
              <h2 className="section-title">Recent shipments</h2>
              <Link to="/shipments" className="small" style={{ fontWeight: 700 }}>See all</Link>
            </div>
            {snap.shipments.length === 0 && <EmptyState icon={<IconBox />} title="No shipments yet"><Link to="/shipments/new" className="btn btn-primary">Create a shipment</Link></EmptyState>}
            {snap.shipments.slice(0, 3).map((s) => {
              const sum = summariseShipment(s, summaries, snap.shipmentCosts)
              return (
                <LinkCard key={s.id} to={`/shipments/${s.id}`}>
                  <div className="between"><strong className="ellipsis">{s.name}</strong><StatusPill status={s.status} /></div>
                  <div className="small muted">{s.platform} · {formatDate(s.purchaseDate)} · {sum.activeOrders} {sum.activeOrders === 1 ? 'order' : 'orders'}</div>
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
