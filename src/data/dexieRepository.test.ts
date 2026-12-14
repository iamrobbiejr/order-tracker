import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { summariseOrders } from '../domain/calc'
import { DexieRepository } from './dexieRepository'

let n = 0
const fresh = () => new DexieRepository(`test-${++n}`)

async function setup(repo: DexieRepository) {
  const clientId = await repo.saveClient({ name: 'Ann' })
  const shipmentId = await repo.saveShipment({ name: 'Cart', platform: 'Shein', currency: 'ZAR', purchaseDate: '2026-12-01', status: 'not_purchased' })
  const orderId = await repo.saveOrder({
    shipmentId, clientId, cartTotal: 100000, feeBps: 1000, feeAmount: 10000, feeOverridden: false,
    discountType: 'none', discountValue: 0, discountAmount: 0, status: 'not_purchased', statusOverridden: false,
  })
  await repo.savePayment(
    { clientId, date: '2026-12-02', amountReceived: 50000, currencyReceived: 'ZAR', amountInBase: 50000, method: 'Cash' },
    [{ orderId, amountInPaymentCurrency: 50000, rate: 1, amountInOrderCurrency: 50000 }],
  )
  return { clientId, shipmentId, orderId }
}

describe('DexieRepository', () => {
  it('keeps createdAt and soft-deletes', async () => {
    const repo = fresh()
    const id = await repo.saveClient({ name: 'Bo' })
    const first = (await repo.snapshot()).clients[0]
    await repo.saveClient({ id, name: 'Bob' })
    const second = (await repo.snapshot()).clients[0]
    expect(second.name).toBe('Bob')
    expect(second.createdAt).toBe(first.createdAt)
    await repo.deleteClient(id)
    expect((await repo.snapshot()).clients).toHaveLength(0)
    expect((await repo.exportTables()).clients).toHaveLength(1) // tombstone kept for sync
  })

  it('pushes shipment status to orders that follow it', async () => {
    const repo = fresh()
    const { shipmentId, orderId } = await setup(repo)
    await repo.setShipmentStatus(shipmentId, 'in_transit')
    expect((await repo.snapshot()).orders[0].status).toBe('in_transit')
    await repo.setOrderStatus(orderId, 'delivered')
    await repo.setShipmentStatus(shipmentId, 'in_storage')
    expect((await repo.snapshot()).orders[0].status).toBe('delivered')
  })

  it('cancel before purchase with refund leaves no balance and no credit', async () => {
    const repo = fresh()
    const { orderId } = await setup(repo)
    await repo.cancelOrder(orderId, { stage: 'before_purchase', date: '2026-12-03', refund: { date: '2026-12-03', method: 'Cash', lines: [{ currency: 'ZAR', amount: 50000, amountInBase: 50000 }] } })
    const s = await repo.snapshot()
    const [sum] = summariseOrders(s.orders, s.adjustments, s.allocations)
    expect(sum.due).toBe(0)
    expect(sum.balance).toBe(0)
    expect(s.payments.reduce((t, p) => t + p.amountReceived, 0)).toBe(0)
  })

  it('cancel after purchase keeps the deposit and writes off the rest', async () => {
    const repo = fresh()
    const { orderId } = await setup(repo)
    await repo.cancelOrder(orderId, { stage: 'after_purchase', date: '2026-12-03' })
    const s = await repo.snapshot()
    const [sum] = summariseOrders(s.orders, s.adjustments, s.allocations)
    expect(sum.due).toBe(50000)
    expect(sum.balance).toBe(0)
    expect(s.adjustments[0]).toMatchObject({ kind: 'write_off', amount: 60000 })
  })

  it('replaces allocations when a payment is edited', async () => {
    const repo = fresh()
    const { clientId } = await setup(repo)
    const s0 = await repo.snapshot()
    const p = s0.payments[0]
    await repo.savePayment({ ...p, clientId, amountReceived: 70000, amountInBase: 70000 }, [])
    const s = await repo.snapshot()
    expect(s.allocations).toHaveLength(0)
    expect(s.payments[0].amountReceived).toBe(70000)
  })

  it('exports and imports everything', async () => {
    const repo = fresh()
    await setup(repo)
    const data = await repo.exportTables()
    const other = fresh()
    await other.importTables(data)
    expect((await other.snapshot()).orders).toHaveLength(1)
  })
})
