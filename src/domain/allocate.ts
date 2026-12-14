// Splitting a payment across a client's open orders (oldest shipment first).
import { convert } from './money'
import type { CurrencyCode } from './types'

export interface OpenOrder {
  orderId: string
  currency: CurrencyCode
  balance: number // still owed, in order currency (> 0)
  sortKey: string // e.g. shipment purchase date + created time; oldest first
}

export interface DraftAllocation {
  orderId: string
  amountInPaymentCurrency: number
  rate: number
  amountInOrderCurrency: number
}

/** Smallest payment-currency amount that converts to at least `target` order-currency cents. */
export function neededInPaymentCurrency(target: number, rate: number): number {
  if (rate === 1) return target
  let x = Math.max(0, Math.floor(target / rate) - 1)
  while (convert(x, rate) < target) x++
  return x
}

/** Builds one allocation line, capping the order-currency amount at the order balance. */
export function makeAllocation(orderId: string, amountInPaymentCurrency: number, rate: number, balance?: number) {
  let inOrder = convert(amountInPaymentCurrency, rate)
  if (balance !== undefined && inOrder > balance) inOrder = balance
  return { orderId, amountInPaymentCurrency, rate, amountInOrderCurrency: inOrder }
}

/**
 * Fills allocations oldest order first. `rates` maps order currency -> rate from the payment currency.
 * Orders whose currency has no rate are skipped. Returns the allocations and what is left over (credit).
 */
export function autoAllocate(
  amount: number,
  paymentCurrency: CurrencyCode,
  orders: OpenOrder[],
  rates: Record<CurrencyCode, number | undefined>,
): { allocations: DraftAllocation[]; leftover: number } {
  let remaining = amount
  const allocations: DraftAllocation[] = []
  const sorted = [...orders].sort((a, b) => a.sortKey.localeCompare(b.sortKey))
  for (const o of sorted) {
    if (remaining <= 0) break
    if (o.balance <= 0) continue
    const rate = o.currency === paymentCurrency ? 1 : rates[o.currency]
    if (!rate) continue
    const need = neededInPaymentCurrency(o.balance, rate)
    const take = Math.min(remaining, need)
    if (take <= 0) continue
    allocations.push(makeAllocation(o.orderId, take, rate, o.balance))
    remaining -= take
  }
  return { allocations, leftover: remaining }
}
