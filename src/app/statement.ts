// Builds the WhatsApp statement text for a client.
import { clientCredit, type OrderSummary } from '../domain/calc'
import { formatMoney } from '../domain/money'
import type { Client, Payment, Allocation, Shipment } from '../domain/types'
import { formatDate } from '../lib/platform'

export function buildStatement(
  businessName: string,
  client: Client,
  orders: OrderSummary[],
  shipments: Shipment[],
  payments: Payment[],
  allocations: Allocation[],
): string {
  const byId = new Map(shipments.map((s) => [s.id, s]))
  const lines = [`*${businessName}*`, `Statement for ${client.name}`, '']
  const owed: Record<string, number> = {}
  for (const o of orders) {
    const s = byId.get(o.order.shipmentId)
    if (!s || (o.due === 0 && o.paid === 0)) continue
    lines.push(`🛍️ ${s.name} (${formatDate(s.purchaseDate)})`)
    lines.push(`Amount due: ${formatMoney(o.due, s.currency)}`)
    lines.push(`Paid: ${formatMoney(o.paid, s.currency)}`)
    lines.push(o.balance > 0 ? `Balance: ${formatMoney(o.balance, s.currency)}` : 'Paid in full ✅')
    lines.push('')
    if (o.balance > 0) owed[s.currency] = (owed[s.currency] ?? 0) + o.balance
  }
  const owedText = Object.entries(owed).map(([c, a]) => formatMoney(a, c)).join(' + ')
  lines.push(owedText ? `*Total still owed: ${owedText}*` : '*Nothing owed. Thank you!* 🎉')
  const credit = Object.entries(clientCredit(payments, allocations)).filter(([, a]) => a > 0)
  if (credit.length) lines.push(`Credit with us: ${credit.map(([c, a]) => formatMoney(a, c)).join(' + ')}`)
  lines.push('', 'Thank you for shopping with us!')
  return lines.join('\n')
}
