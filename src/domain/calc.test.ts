import { describe, expect, it } from 'vitest'
import { autoAllocate, neededInPaymentCurrency } from './allocate'
import { amountDue, clientCredit, computeStats, summariseOrders, summariseShipment, whoOwesMe } from './calc'
import { currencyFromLocale } from './currency'
import type { Adjustment, Allocation, Client, Order, Payment, Shipment, ShipmentCost } from './types'

const t = '2026-01-01T00:00:00.000Z'
const rec = { createdAt: t, updatedAt: t }

const shipment: Shipment = { ...rec, id: 's1', name: 'Dec Shein', platform: 'Shein', currency: 'ZAR', purchaseDate: '2026-12-01', status: 'purchased' }
const order = (id: string, cart: number, extra: Partial<Order> = {}): Order => ({
  ...rec, id, shipmentId: 's1', clientId: 'c1', cartTotal: cart, feeBps: 1000, feeAmount: cart / 10, feeOverridden: false,
  discountType: 'none', discountValue: 0, discountAmount: 0, status: 'purchased', statusOverridden: false, ...extra,
})
const alloc = (orderId: string, amount: number, paymentId = 'p1'): Allocation => ({
  ...rec, id: `a-${orderId}-${paymentId}`, paymentId, orderId, amountInPaymentCurrency: amount, rate: 1, amountInOrderCurrency: amount,
})

describe('order balance', () => {
  it('subtracts adjustments and allocations', () => {
    const o = order('o1', 100000)
    const adj: Adjustment[] = [{ ...rec, id: 'j1', orderId: 'o1', kind: 'partial_cancel', amount: 20000, date: '2026-12-02' }]
    expect(amountDue(o, adj)).toBe(90000)
    const [s] = summariseOrders([o], adj, [alloc('o1', 50000)])
    expect(s.balance).toBe(40000)
    expect(s.status).toBe('part_paid')
  })
  it('cancelled before purchase owes nothing', () => {
    const o = order('o1', 100000, { status: 'cancelled', cancelledStage: 'before_purchase' })
    expect(amountDue(o, [])).toBe(0)
  })
  it('cancelled after purchase keeps the deposit once written off', () => {
    const o = order('o1', 100000, { status: 'cancelled', cancelledStage: 'after_purchase' })
    const adj: Adjustment[] = [{ ...rec, id: 'j1', orderId: 'o1', kind: 'write_off', amount: 80000, date: '2026-12-02' }]
    const [s] = summariseOrders([o], adj, [alloc('o1', 30000)])
    expect(s.due).toBe(30000)
    expect(s.balance).toBe(0)
    expect(s.status).toBe('paid')
  })
})

describe('shipment profit', () => {
  it('is billed minus costs, and coupons become profit', () => {
    const orders = summariseOrders([order('o1', 100000), order('o2', 50000)], [], [])
    const costs: ShipmentCost[] = [
      { ...rec, id: 'k1', shipmentId: 's1', kind: 'store', amount: 130000, currency: 'ZAR', rateToShipment: 1, amountInShipmentCurrency: 130000 },
      { ...rec, id: 'k2', shipmentId: 's1', kind: 'storage', amount: 5000, currency: 'ZAR', rateToShipment: 1, amountInShipmentCurrency: 5000 },
    ]
    const s = summariseShipment(shipment, orders, costs)
    expect(s.billed).toBe(165000) // carts 150,000 + fees 15,000
    expect(s.costs).toBe(135000)
    expect(s.profit).toBe(30000)
    expect(s.stillOwed).toBe(165000)
  })
})

describe('credit', () => {
  it('is payments minus allocations per currency', () => {
    const payments: Payment[] = [
      { ...rec, id: 'p1', clientId: 'c1', date: '2026-12-01', amountReceived: 200000, currencyReceived: 'ZAR', amountInBase: 200000, method: 'Cash' },
      { ...rec, id: 'p2', clientId: 'c1', date: '2026-12-02', amountReceived: -20000, currencyReceived: 'ZAR', amountInBase: -20000, method: 'Cash' },
    ]
    expect(clientCredit(payments, [alloc('o1', 150000)])).toEqual({ ZAR: 30000 })
  })
})

describe('auto allocation', () => {
  it('fills oldest first and leaves the rest as credit', () => {
    const r = autoAllocate(200000, 'ZAR', [
      { orderId: 'new', currency: 'ZAR', balance: 150000, sortKey: '2026-12-10' },
      { orderId: 'old', currency: 'ZAR', balance: 100000, sortKey: '2026-11-01' },
    ], {})
    expect(r.allocations.map((a) => [a.orderId, a.amountInOrderCurrency])).toEqual([['old', 100000], ['new', 100000]])
    expect(r.leftover).toBe(0)
    const r2 = autoAllocate(300000, 'ZAR', [{ orderId: 'x', currency: 'ZAR', balance: 100000, sortKey: 'a' }], {})
    expect(r2.leftover).toBe(200000)
  })
  it('converts across currencies with the payment rate', () => {
    // USD 10 at 15 covers a ZAR 150 order exactly.
    const r = autoAllocate(1000, 'USD', [{ orderId: 'z', currency: 'ZAR', balance: 15000, sortKey: 'a' }], { ZAR: 15 })
    expect(r.allocations[0]).toMatchObject({ amountInPaymentCurrency: 1000, amountInOrderCurrency: 15000 })
    expect(r.leftover).toBe(0)
  })
  it('skips orders without a rate', () => {
    const r = autoAllocate(1000, 'USD', [{ orderId: 'z', currency: 'ZAR', balance: 15000, sortKey: 'a' }], {})
    expect(r.allocations).toHaveLength(0)
    expect(r.leftover).toBe(1000)
  })
  it('finds the smallest covering amount', () => {
    expect(neededInPaymentCurrency(10000, 18.2)).toBe(550) // 550 * 18.2 = 10010
  })
})

describe('stats', () => {
  it('groups money in, billed and profit by month and year', () => {
    const usdShipment: Shipment = { ...shipment, id: 's2', currency: 'USD', rateToBase: 18, purchaseDate: '2026-11-15' }
    const noRate: Shipment = { ...shipment, id: 's3', currency: 'USD', purchaseDate: '2026-11-15' }
    const orders = [order('o1', 100000), order('o2', 10000, { shipmentId: 's2' }), order('o3', 10000, { shipmentId: 's3' })]
    const payments: Payment[] = [
      { ...rec, id: 'p1', clientId: 'c1', date: '2026-12-05', amountReceived: 50000, currencyReceived: 'ZAR', amountInBase: 50000, method: 'Cash' },
    ]
    const st = computeStats({ baseCurrency: 'ZAR', shipments: [shipment, usdShipment, noRate], orders, adjustments: [], allocations: [alloc('o1', 50000)], costs: [], payments })
    expect(st.months.map((m) => m.key)).toEqual(['2026-12', '2026-11'])
    expect(st.months[0]).toMatchObject({ moneyIn: 50000, billed: 110000, profit: 110000 })
    expect(st.months[1]).toMatchObject({ billed: 198000 }) // USD 110 * 18
    expect(st.years[0].billed).toBe(308000)
    expect(st.missingRates).toBe(1)
    expect(st.stillOwed).toBe(60000 + 198000)
  })
})

describe('who owes me', () => {
  it('sorts by largest balance', () => {
    const clients: Client[] = [{ ...rec, id: 'c1', name: 'Ann' }, { ...rec, id: 'c2', name: 'Bo' }, { ...rec, id: 'c3', name: 'Cy' }]
    const sums = summariseOrders([order('o1', 10000), order('o2', 90000, { clientId: 'c2' })], [], [])
    const list = whoOwesMe(clients, [shipment], sums, [], [], 'ZAR')
    expect(list.map((d) => d.client.name)).toEqual(['Bo', 'Ann'])
  })
})

describe('currency defaults', () => {
  it('guesses from the region', () => {
    expect(currencyFromLocale('en-ZA')).toBe('ZAR')
    expect(currencyFromLocale('en-ZW')).toBe('USD')
    expect(currencyFromLocale(undefined)).toBe('USD')
  })
})
