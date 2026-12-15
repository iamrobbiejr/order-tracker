import { Link } from 'react-router-dom'
import { useSettings } from '../app/settings'
import { buildStatement } from '../app/statement'
import { useSnapshot } from '../app/useSnapshot'
import { summariseOrders, whoOwesMe } from '../domain/calc'
import { formatMoney } from '../domain/money'
import { shareText } from '../lib/platform'
import { EmptyState, Header, Loading } from '../ui/components'
import { initials } from '../lib/format'
import { IconCheck, IconShare } from '../ui/icons'

export function WhoOwes() {
  const settings = useSettings()
  const snap = useSnapshot()
  if (!snap) return (<><Header title="Who owes me" back /><Loading /></>)
  const summaries = summariseOrders(snap.orders, snap.adjustments, snap.allocations)
  const debtors = whoOwesMe(snap.clients, snap.shipments, summaries, snap.payments, snap.allocations, settings.baseCurrency)
  const total = debtors.reduce((s, d) => s + d.owedInBase, 0)
  return (
    <>
      <Header title="Who owes me" sub={debtors.length ? `${debtors.length} ${debtors.length === 1 ? 'client' : 'clients'} · ${formatMoney(total, settings.baseCurrency)}` : undefined} back />
      <main className="main">
        {debtors.length === 0 && <EmptyState icon={<IconCheck />} title="Nobody owes you anything" text="All orders are paid in full." />}
        {debtors.map((d) => (
          <div key={d.client.id} className="card row">
            <Link to={`/clients/${d.client.id}`} className="row grow" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className="avatar">{initials(d.client.name)}</span>
              <div className="grow">
                <div style={{ fontWeight: 700 }} className="ellipsis">{d.client.name}</div>
                <div className="owed">{Object.entries(d.owed).map(([c, a]) => formatMoney(a, c)).join(' + ')}</div>
                {Object.entries(d.credit).filter(([, a]) => a > 0).length > 0 && (
                  <div className="caption muted">Has credit: {Object.entries(d.credit).filter(([, a]) => a > 0).map(([c, a]) => formatMoney(a, c)).join(' + ')}</div>
                )}
              </div>
            </Link>
            <button
              className="icon-btn"
              style={{ color: 'var(--teal-dark)' }}
              aria-label={`Send statement to ${d.client.name}`}
              onClick={() =>
                shareText(
                  buildStatement(settings.businessName, d.client, summaries.filter((o) => o.order.clientId === d.client.id), snap.shipments, snap.payments.filter((p) => p.clientId === d.client.id), snap.allocations),
                  d.client.phone,
                )
              }
            >
              <IconShare />
            </button>
          </div>
        ))}
      </main>
    </>
  )
}
