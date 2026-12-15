import { useState } from 'react'
import { useSettings } from '../app/settings'
import { useSnapshot } from '../app/useSnapshot'
import { computeStats, type PeriodStats } from '../domain/calc'
import { formatMoney } from '../domain/money'
import { STATUS_LABELS, type OrderStatus } from '../domain/types'
import { monthLabel } from '../lib/platform'
import { Card, CountMoney, EmptyState, Header, Loading, Segmented } from '../ui/components'
import { IconChart } from '../ui/icons'

export function Stats() {
  const settings = useSettings()
  const snap = useSnapshot()
  const [period, setPeriod] = useState<'month' | 'year'>('month')
  if (!snap) return (<><Header title="Stats" /><Loading /></>)
  const base = settings.baseCurrency
  const stats = computeStats({ baseCurrency: base, shipments: snap.shipments, orders: snap.orders, adjustments: snap.adjustments, allocations: snap.allocations, costs: snap.shipmentCosts, payments: snap.payments })
  const rows = period === 'month' ? stats.months : stats.years
  const label = (k: string) => (period === 'month' ? monthLabel(k) : k)

  return (
    <>
      <Header title="Stats" sub={`All amounts in ${base}`} />
      <main className="main">
        <Card className="hero">
          <div className="muted small">Still owed to you today</div>
          <div className="big-money"><CountMoney amount={stats.stillOwed} currency={base} /></div>
        </Card>
        {stats.missingRates > 0 && <p className="notice">{stats.missingRates} shipment(s) in another currency have no rate to {base}, so they are left out. Add the rate on the shipment.</p>}
        <Segmented label="Show by" value={period} onChange={setPeriod} options={[{ value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
        {rows.length === 0 ? (
          <EmptyState icon={<IconChart />} title="No numbers yet" text="Stats appear once you have shipments and payments." />
        ) : (
          <>
            <Card className="stack">
              <h2 className="card-title">Money in and profit</h2>
              <BarChart rows={rows.slice(0, period === 'month' ? 6 : 5).reverse()} label={label} currency={base} />
              <div className="legend">
                <span style={{ ['--c' as string]: 'var(--teal)' }}>Money in</span>
                <span style={{ ['--c' as string]: 'var(--coral)' }}>Profit</span>
              </div>
            </Card>
            <Card>
              <table className="data">
                <thead>
                  <tr><th>{period === 'month' ? 'Month' : 'Year'}</th><th>Money in</th><th>Billed</th><th>Profit</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td>{label(r.key)}</td>
                      <td>{formatMoney(r.moneyIn, base).replace(`${base} `, '')}</td>
                      <td>{formatMoney(r.billed, base).replace(`${base} `, '')}</td>
                      <td className={r.profit < 0 ? 'owed' : ''}>{formatMoney(r.profit, base).replace(`${base} `, '')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card className="stack small">
              <p><strong>Money in</strong>: payments received minus refunds, by payment date.</p>
              <p><strong>Billed</strong>: what clients owe for orders, by shipment date.</p>
              <p><strong>Profit</strong>: billed minus what the shipment cost you (store, storage, courier). It includes money clients still owe.</p>
            </Card>
          </>
        )}
        <Card>
          <h2 className="card-title" style={{ marginBottom: 8 }}>Orders by status</h2>
          {(Object.keys(STATUS_LABELS) as OrderStatus[]).map((s) => (
            <div key={s} className="kv"><span className="muted">{STATUS_LABELS[s]}</span><strong>{stats.statusCounts[s] ?? 0}</strong></div>
          ))}
        </Card>
      </main>
    </>
  )
}

function BarChart({ rows, label, currency }: { rows: PeriodStats[]; label: (k: string) => string; currency: string }) {
  const W = 320, H = 180, pad = 24
  const values = rows.flatMap((r) => [r.moneyIn, r.profit])
  const max = Math.max(1, ...values)
  const min = Math.min(0, ...values)
  const range = max - min
  const y = (v: number) => pad + ((max - v) / range) * (H - pad * 2)
  const groupW = (W - 8) / rows.length
  const barW = Math.min(22, groupW / 3)
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Money in and profit in ${currency}`}>
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      {rows.map((r, i) => {
        const cx = 4 + groupW * i + groupW / 2
        const bar = (v: number, x: number, fill: string) => (
          <rect className="bar" style={{ transformOrigin: v < 0 ? 'top' : 'bottom', animationDelay: `${120 + i * 60}ms` }} x={x} y={Math.min(y(v), y(0))} width={barW} height={Math.max(1, Math.abs(y(v) - y(0)))} rx="4" fill={fill}>
            <title>{formatMoney(v, currency)}</title>
          </rect>
        )
        return (
          <g key={r.key}>
            {bar(r.moneyIn, cx - barW - 2, 'var(--teal)')}
            {bar(r.profit, cx + 2, 'var(--coral)')}
            <text x={cx} y={H - 4} textAnchor="middle" fontSize="11" fill="var(--ink-muted)">{label(r.key).replace(/ \d{4}$/, '')}</text>
          </g>
        )
      })}
    </svg>
  )
}
