// Pure business calculations. Plain data in, plain data out. See CLAUDE.md "Money rules".
import { convert, percentOfRounded } from './money'
import type {
  Adjustment,
  Allocation,
  Client,
  CurrencyCode,
  DiscountType,
  Order,
  Payment,
  PayStatus,
  Shipment,
  ShipmentCost,
} from './types'

// ---------- Order pricing ----------

export function computeFee(cartTotal: number, feeBps: number, step: number): number {
  return percentOfRounded(cartTotal, feeBps, step)
}

export function computeDiscount(
  cartTotal: number,
  feeAmount: number,
  type: DiscountType,
  value: number,
  step: number,
): number {
  const subtotal = cartTotal + feeAmount
  if (type === 'none' || value <= 0) return 0
  const raw = type === 'flat' ? value : percentOfRounded(subtotal, value, step)
  return Math.min(raw, Math.max(0, subtotal))
}

export interface PricingInput {
  cartTotal: number
  feeBps: number
  feeAmount: number
  feeOverridden: boolean
  discountType: DiscountType
  discountValue: number
}

/** Fills in the frozen fee and discount amounts for an order. */
export function priceOrder<T extends PricingInput>(input: T, step: number): T & { discountAmount: number } {
  const feeAmount = input.feeOverridden ? input.feeAmount : computeFee(input.cartTotal, input.feeBps, step)
  const discountAmount = computeDiscount(input.cartTotal, feeAmount, input.discountType, input.discountValue, step)
  return { ...input, feeAmount, discountAmount }
}

export function sumAdjustments(adjustments: Adjustment[]): number {
  return adjustments.reduce((s, a) => s + a.amount, 0)
}

/** Amount due before adjustments: cart + fee - discount. */
export function grossDue(order: Pick<Order, 'cartTotal' | 'feeAmount' | 'discountAmount'>): number {
  return Math.max(0, order.cartTotal + order.feeAmount - order.discountAmount)
}

export function isCancelledBeforePurchase(order: Order): boolean {
  return order.status === 'cancelled' && order.cancelledStage === 'before_purchase'
}

/** What the client owes for this order in total (after adjustments). 0 if cancelled before purchase. */
export function amountDue(order: Order, adjustments: Adjustment[]): number {
  if (isCancelledBeforePurchase(order)) return 0
  return Math.max(0, grossDue(order) - sumAdjustments(adjustments))
}

export function paidToOrder(orderId: string, allocations: Allocation[]): number {
  return allocations.filter((a) => a.orderId === orderId).reduce((s, a) => s + a.amountInOrderCurrency, 0)
}

export function payStatus(due: number, paid: number): PayStatus {
  if (paid >= due) return 'paid'
  if (paid > 0) return 'part_paid'
  return 'unpaid'
}

/** Largest partial-cancel adjustment allowed: it may not push amount due below what is already paid. */
export function maxPartialCancel(due: number, paid: number): number {
  return Math.max(0, due - paid)
}

export interface OrderSummary {
  order: Order
  due: number
  paid: number
  balance: number // positive = still owed
  status: PayStatus
}

/** Groups records by a key once, so summaries stay fast with thousands of rows. */
function groupBy<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const k = key(r)
    const list = m.get(k)
    if (list) list.push(r)
    else m.set(k, [r])
  }
  return m
}

export function summariseOrders(orders: Order[], adjustments: Adjustment[], allocations: Allocation[]): OrderSummary[] {
  const adjBy = groupBy(adjustments, (a) => a.orderId)
  const allocBy = groupBy(allocations, (a) => a.orderId)
  return orders.map((order) => {
    const due = amountDue(order, adjBy.get(order.id) ?? [])
    const paid = (allocBy.get(order.id) ?? []).reduce((s, a) => s + a.amountInOrderCurrency, 0)
    return { order, due, paid, balance: due - paid, status: payStatus(due, paid) }
  })
}

// ---------- Client credit ----------

/** Unallocated money per currency for each payment. */
export function paymentRemaining(payment: Payment, allocations: Allocation[]): number {
  const used = allocations.filter((a) => a.paymentId === payment.id).reduce((s, a) => s + a.amountInPaymentCurrency, 0)
  return payment.amountReceived - used
}

/** Client credit per currency: payments - refunds - amounts allocated. Only non-zero entries. */
export function clientCredit(payments: Payment[], allocations: Allocation[]): Record<CurrencyCode, number> {
  const allocBy = groupBy(allocations, (a) => a.paymentId)
  const credit: Record<string, number> = {}
  for (const p of payments) {
    const used = (allocBy.get(p.id) ?? []).reduce((s, a) => s + a.amountInPaymentCurrency, 0)
    credit[p.currencyReceived] = (credit[p.currencyReceived] ?? 0) + p.amountReceived - used
  }
  for (const k of Object.keys(credit)) if (credit[k] === 0) delete credit[k]
  return credit
}

// ---------- Shipments ----------

export function toBase(amount: number, currency: CurrencyCode, base: CurrencyCode, rateToBase?: number): number | null {
  if (currency === base) return amount
  if (!rateToBase) return null
  return convert(amount, rateToBase)
}

export interface ShipmentSummary {
  shipment: Shipment
  orders: OrderSummary[]
  activeOrders: number
  billed: number
  costs: number
  profit: number
  stillOwed: number
  paid: number
}

export function summariseShipment(
  shipment: Shipment,
  orders: OrderSummary[],
  costs: ShipmentCost[],
): ShipmentSummary {
  const mine = orders.filter((o) => o.order.shipmentId === shipment.id)
  const billed = mine.reduce((s, o) => s + o.due, 0)
  const costTotal = costs.filter((c) => c.shipmentId === shipment.id).reduce((s, c) => s + c.amountInShipmentCurrency, 0)
  return {
    shipment,
    orders: mine,
    activeOrders: mine.filter((o) => o.order.status !== 'cancelled').length,
    billed,
    costs: costTotal,
    profit: billed - costTotal,
    stillOwed: mine.reduce((s, o) => s + Math.max(0, o.balance), 0),
    paid: mine.reduce((s, o) => s + o.paid, 0),
  }
}

// ---------- Stats ----------

export interface PeriodStats {
  key: string // "2026-12" or "2026"
  moneyIn: number
  billed: number
  profit: number
}

export interface Stats {
  months: PeriodStats[]
  years: PeriodStats[]
  stillOwed: number
  missingRates: number // shipments in another currency without a rate to base
  statusCounts: Record<string, number>
}

export interface StatsInput {
  baseCurrency: CurrencyCode
  shipments: Shipment[]
  orders: Order[]
  adjustments: Adjustment[]
  allocations: Allocation[]
  costs: ShipmentCost[]
  payments: Payment[]
}

export function computeStats(input: StatsInput): Stats {
  const { baseCurrency, shipments } = input
  const summaries = summariseOrders(input.orders, input.adjustments, input.allocations)
  const months = new Map<string, PeriodStats>()
  const years = new Map<string, PeriodStats>()
  const bucket = (map: Map<string, PeriodStats>, key: string) => {
    let b = map.get(key)
    if (!b) {
      b = { key, moneyIn: 0, billed: 0, profit: 0 }
      map.set(key, b)
    }
    return b
  }
  const add = (date: string, field: 'moneyIn' | 'billed' | 'profit', amount: number) => {
    bucket(months, date.slice(0, 7))[field] += amount
    bucket(years, date.slice(0, 4))[field] += amount
  }

  for (const p of input.payments) add(p.date, 'moneyIn', p.amountInBase)

  let stillOwed = 0
  let missingRates = 0
  for (const s of shipments) {
    const sum = summariseShipment(s, summaries, input.costs)
    const billed = toBase(sum.billed, s.currency, baseCurrency, s.rateToBase)
    const profit = toBase(sum.profit, s.currency, baseCurrency, s.rateToBase)
    const owed = toBase(sum.stillOwed, s.currency, baseCurrency, s.rateToBase)
    if (billed === null || profit === null || owed === null) {
      missingRates++
      continue
    }
    add(s.purchaseDate, 'billed', billed)
    add(s.purchaseDate, 'profit', profit)
    stillOwed += owed
  }

  const statusCounts: Record<string, number> = {}
  for (const o of input.orders) statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1

  const sortDesc = (a: PeriodStats, b: PeriodStats) => b.key.localeCompare(a.key)
  return {
    months: [...months.values()].sort(sortDesc),
    years: [...years.values()].sort(sortDesc),
    stillOwed,
    missingRates,
    statusCounts,
  }
}

// ---------- Who owes me ----------

export interface Debtor {
  client: Client
  owed: Record<CurrencyCode, number>
  owedInBase: number
  credit: Record<CurrencyCode, number>
}

export function whoOwesMe(
  clients: Client[],
  shipments: Shipment[],
  summaries: OrderSummary[],
  payments: Payment[],
  allocations: Allocation[],
  baseCurrency: CurrencyCode,
): Debtor[] {
  const shipmentById = new Map(shipments.map((s) => [s.id, s]))
  const result: Debtor[] = []
  for (const client of clients) {
    const owed: Record<string, number> = {}
    let owedInBase = 0
    for (const o of summaries) {
      if (o.order.clientId !== client.id || o.balance <= 0) continue
      const s = shipmentById.get(o.order.shipmentId)
      if (!s) continue
      owed[s.currency] = (owed[s.currency] ?? 0) + o.balance
      owedInBase += toBase(o.balance, s.currency, baseCurrency, s.rateToBase) ?? 0
    }
    const credit = clientCredit(
      payments.filter((p) => p.clientId === client.id),
      allocations,
    )
    if (Object.keys(owed).length > 0) result.push({ client, owed, owedInBase, credit })
  }
  return result.sort((a, b) => b.owedInBase - a.owedInBase)
}

// ---------- Cancellation refunds ----------

export interface RefundLine {
  currency: CurrencyCode
  amount: number // positive amount to give back, in the payment's currency
  amountInBase: number
  rateToBase?: number
}

/**
 * The money to give back when an order is cancelled before purchase: what was allocated to it,
 * grouped by the currency it was paid in, so the client's credit nets to zero per currency.
 */
export function refundLinesForOrder(orderId: string, allocations: Allocation[], payments: Payment[]): RefundLine[] {
  const byId = new Map(payments.map((p) => [p.id, p]))
  const lines = new Map<string, RefundLine>()
  for (const a of allocations) {
    if (a.orderId !== orderId) continue
    const p = byId.get(a.paymentId)
    if (!p || p.amountReceived === 0) continue
    const share = Math.round((p.amountInBase * a.amountInPaymentCurrency) / p.amountReceived)
    const line = lines.get(p.currencyReceived) ?? { currency: p.currencyReceived, amount: 0, amountInBase: 0, rateToBase: p.rateToBase }
    line.amount += a.amountInPaymentCurrency
    line.amountInBase += share
    lines.set(p.currencyReceived, line)
  }
  return [...lines.values()].filter((l) => l.amount > 0)
}
