// Turns a client's unallocated credit into allocations on their open orders (oldest first).
import { autoAllocate, type DraftAllocation, type OpenOrder } from '../domain/allocate'
import { paymentRemaining, type OrderSummary } from '../domain/calc'
import type { Allocation, Payment, Shipment } from '../domain/types'

/** Rate from a payment's currency to an order's currency, when it can be worked out from saved rates. */
export function knownRate(payment: Payment, orderCurrency: string, shipment: Shipment | undefined, base: string): number | undefined {
  if (payment.currencyReceived === orderCurrency) return 1
  if (orderCurrency === base && payment.rateToBase) return payment.rateToBase
  if (payment.currencyReceived === base && shipment?.rateToBase) return 1 / shipment.rateToBase
  return undefined
}

export function openOrdersFor(clientId: string, summaries: OrderSummary[], shipments: Shipment[]): OpenOrder[] {
  const byId = new Map(shipments.map((s) => [s.id, s]))
  return summaries
    .filter((o) => o.order.clientId === clientId && o.balance > 0)
    .map((o) => {
      const s = byId.get(o.order.shipmentId)
      return { orderId: o.order.id, currency: s?.currency ?? '', balance: o.balance, sortKey: `${s?.purchaseDate ?? ''}|${o.order.createdAt}` }
    })
}

export function planCreditUse(
  clientId: string,
  payments: Payment[],
  allocations: Allocation[],
  summaries: OrderSummary[],
  shipments: Shipment[],
  base: string,
): (DraftAllocation & { paymentId: string })[] {
  const open = openOrdersFor(clientId, summaries, shipments)
  const byOrder = new Map(open.map((o) => [o.orderId, o]))
  const shipmentByOrder = new Map(summaries.map((o) => [o.order.id, shipments.find((s) => s.id === o.order.shipmentId)]))
  const result: (DraftAllocation & { paymentId: string })[] = []
  const mine = payments.filter((p) => p.clientId === clientId && p.amountReceived > 0).sort((a, b) => a.date.localeCompare(b.date))
  for (const p of mine) {
    const remaining = paymentRemaining(p, allocations)
    if (remaining <= 0) continue
    const rates: Record<string, number | undefined> = {}
    for (const o of open) rates[o.currency] = knownRate(p, o.currency, shipmentByOrder.get(o.orderId), base)
    const plan = autoAllocate(remaining, p.currencyReceived, [...byOrder.values()], rates)
    for (const a of plan.allocations) {
      result.push({ ...a, paymentId: p.id })
      const o = byOrder.get(a.orderId)
      if (o) {
        o.balance -= a.amountInOrderCurrency
        if (o.balance <= 0) byOrder.delete(a.orderId)
      }
    }
  }
  return result
}
