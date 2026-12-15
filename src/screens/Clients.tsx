import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSnapshot } from '../app/useSnapshot'
import { summariseOrders } from '../domain/calc'
import { formatMoney } from '../domain/money'
import { EmptyState, Fab, Header, Loading } from '../ui/components'
import { initials } from '../lib/format'
import { IconChevron, IconUsers } from '../ui/icons'

export function Clients() {
  const snap = useSnapshot()
  const [q, setQ] = useState('')
  if (!snap) return (<><Header title="Clients" /><Loading /></>)
  const summaries = summariseOrders(snap.orders, snap.adjustments, snap.allocations)
  const shipCur = new Map(snap.shipments.map((s) => [s.id, s.currency]))
  const owedBy = new Map<string, Record<string, number>>()
  for (const o of summaries) {
    if (o.balance <= 0) continue
    const cur = shipCur.get(o.order.shipmentId) ?? ''
    const rec = owedBy.get(o.order.clientId) ?? {}
    rec[cur] = (rec[cur] ?? 0) + o.balance
    owedBy.set(o.order.clientId, rec)
  }
  const query = q.trim().toLowerCase()
  const itemText = new Map<string, string>()
  for (const o of snap.orders) itemText.set(o.clientId, `${itemText.get(o.clientId) ?? ''} ${o.notes ?? ''}`)
  for (const i of snap.items) {
    const o = snap.orders.find((x) => x.id === i.orderId)
    if (o) itemText.set(o.clientId, `${itemText.get(o.clientId) ?? ''} ${i.description} ${i.notes ?? ''}`)
  }
  const list = snap.clients.filter((c) => !query || `${c.name} ${c.phone ?? ''} ${c.notes ?? ''} ${itemText.get(c.id) ?? ''}`.toLowerCase().includes(query))

  return (
    <>
      <Header title="Clients" sub={`${snap.clients.length} ${snap.clients.length === 1 ? 'client' : 'clients'}`} />
      <main className="main">
        {snap.clients.length === 0 ? (
          <EmptyState icon={<IconUsers />} title="No clients yet" text="Add the people you buy for. A name or nickname is enough.">
            <Link to="/clients/new" className="btn btn-primary">Add a client</Link>
          </EmptyState>
        ) : (
          <>
            <input className="input" type="search" placeholder="Search names, items, notes" aria-label="Search clients" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
              {list.length === 0 && <p className="muted" style={{ padding: 12 }}>No client matches “{q}”.</p>}
              {list.map((c) => {
                const owed = owedBy.get(c.id)
                return (
                  <Link key={c.id} to={`/clients/${c.id}`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="avatar">{initials(c.name)}</span>
                    <div className="grow">
                      <div style={{ fontWeight: 700 }} className="ellipsis">{c.name}</div>
                      {owed ? (
                        <div className="small owed">Owes {Object.entries(owed).map(([cur, a]) => formatMoney(a, cur)).join(' + ')}</div>
                      ) : (
                        <div className="small muted">Nothing owed</div>
                      )}
                    </div>
                    <span className="muted"><IconChevron /></span>
                  </Link>
                )
              })}
            </div>
          </>
        )}
      </main>
      <Fab to="/clients/new" label="Client" />
    </>
  )
}
