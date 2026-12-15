import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSnapshot } from '../app/useSnapshot'
import { summariseOrders, summariseShipment } from '../domain/calc'
import { formatDate } from '../lib/platform'
import { EmptyState, Fab, Header, LinkCard, Loading, Money, StatusPill } from '../ui/components'
import { IconBox } from '../ui/icons'

export function Shipments() {
  const snap = useSnapshot()
  const [q, setQ] = useState('')
  if (!snap) return (<><Header title="Shipments" /><Loading /></>)
  const summaries = summariseOrders(snap.orders, snap.adjustments, snap.allocations)
  const query = q.trim().toLowerCase()
  const list = snap.shipments.filter((s) => !query || `${s.name} ${s.platform}`.toLowerCase().includes(query))
  return (
    <>
      <Header title="Shipments" sub="One store purchase for many clients" />
      <main className="main">
        {snap.shipments.length > 4 && (
          <input className="input" type="search" placeholder="Search shipments" aria-label="Search shipments" value={q} onChange={(e) => setQ(e.target.value)} />
        )}
        {snap.shipments.length === 0 ? (
          <EmptyState icon={<IconBox />} title="No shipments yet" text="A shipment is one store purchase, like one Shein cart, with orders for many clients.">
            <Link to="/shipments/new" className="btn btn-primary">Create a shipment</Link>
          </EmptyState>
        ) : (
          list.map((s) => {
            const sum = summariseShipment(s, summaries, snap.shipmentCosts)
            return (
              <LinkCard key={s.id} to={`/shipments/${s.id}`}>
                <div className="between"><strong className="ellipsis">{s.name}</strong><StatusPill status={s.status} /></div>
                <div className="small muted">{s.platform} · {formatDate(s.purchaseDate)} · {sum.activeOrders} {sum.activeOrders === 1 ? 'order' : 'orders'}</div>
                <div className="between small" style={{ marginTop: 6 }}>
                  <span>Profit <Money amount={sum.profit} currency={s.currency} className={sum.profit < 0 ? 'owed' : 'okc'} /></span>
                  {sum.stillOwed > 0 && <span>Owed <Money amount={sum.stillOwed} currency={s.currency} className="owed" /></span>}
                </div>
              </LinkCard>
            )
          })
        )}
      </main>
      <Fab to="/shipments/new" label="Shipment" />
    </>
  )
}
