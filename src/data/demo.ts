// Sample data for demo mode. Lives in its own database, never mixed with real records.
import { autoAllocate } from '../domain/allocate'
import { priceOrder, summariseOrders } from '../domain/calc'
import { convert } from '../domain/money'
import type { Settings, ShipmentStatus } from '../domain/types'
import { SCHEMA_VERSION } from './db'
import { repo } from './index'

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

export async function seedDemo(): Promise<void> {
  if (await repo.getSettings()) return
  const stamp = new Date().toISOString()
  const settings: Settings = {
    id: 'settings', businessName: 'Demo Boutique', pinHash: '', pinSalt: '', pinIterations: 0,
    baseCurrency: 'ZAR', favouriteCurrencies: ['USD', 'ZAR', 'ZWG'], defaultFeeBps: 1000, roundingStep: 100,
    relockMinutes: 5, backupIntervalDays: 14, lastBackupAt: stamp, backupEncrypted: true,
    schemaVersion: SCHEMA_VERSION, createdAt: stamp, updatedAt: stamp,
  }
  await repo.saveSettings(settings)

  const names = [['Tariro', '+263771234567'], ['Nomsa', '+27821234567'], ['Chipo', ''], ['Lerato', '+27831234567'], ['Rudo', '']]
  const clients: string[] = []
  for (const [name, phone] of names) clients.push(await repo.saveClient({ name, phone: phone || undefined }))

  const shipments: { name: string; platform: string; date: string; status: ShipmentStatus; carts: [number, number][]; store: number; storage: number; delivery: number }[] = [
    { name: 'October Shein haul', platform: 'Shein', date: daysAgo(70), status: 'delivered', carts: [[0, 85000], [1, 120000], [2, 45000]], store: 215000, storage: 15000, delivery: 30000 },
    { name: 'November Shein cart', platform: 'Shein', date: daysAgo(35), status: 'in_storage', carts: [[0, 60000], [3, 150000], [4, 98000], [1, 40000]], store: 305000, storage: 15000, delivery: 35000 },
    { name: 'Takealot December', platform: 'Takealot', date: daysAgo(6), status: 'in_transit', carts: [[2, 230000], [4, 75000]], store: 290000, storage: 0, delivery: 25000 },
  ]

  for (const s of shipments) {
    const shipmentId = await repo.saveShipment({ name: s.name, platform: s.platform, currency: 'ZAR', purchaseDate: s.date, status: s.status, notes: 'Used a 10% store coupon' })
    for (const [kind, amount] of [['store', s.store], ['storage', s.storage], ['delivery', s.delivery]] as const) {
      if (amount) await repo.saveCost({ shipmentId, kind, amount, currency: 'ZAR', rateToShipment: 1, amountInShipmentCurrency: amount })
    }
    for (const [ci, cart] of s.carts) {
      const priced = priceOrder({ cartTotal: cart, feeBps: 1000, feeAmount: 0, feeOverridden: false, discountType: 'none' as const, discountValue: 0 }, 100)
      await repo.saveOrder({ ...priced, shipmentId, clientId: clients[ci], status: s.status, statusOverridden: false })
    }
  }

  // Payments: some paid in full, some deposits, one in USD.
  const snap = await repo.snapshot()
  const sums = summariseOrders(snap.orders, [], [])
  const pay = async (ci: number, amount: number, currency: string, rateToBase: number | undefined, date: string, method: string) => {
    const open = sums
      .filter((o) => o.order.clientId === clients[ci])
      .map((o) => ({ orderId: o.order.id, currency: 'ZAR', balance: o.balance, sortKey: snap.shipments.find((x) => x.id === o.order.shipmentId)?.purchaseDate ?? '' }))
    const { allocations } = autoAllocate(amount, currency, open, { ZAR: rateToBase })
    for (const a of allocations) {
      const o = sums.find((x) => x.order.id === a.orderId)
      if (o) o.balance -= a.amountInOrderCurrency
    }
    const amountInBase = currency === 'ZAR' ? amount : convert(amount, rateToBase ?? 1)
    await repo.savePayment({ clientId: clients[ci], date, amountReceived: amount, currencyReceived: currency, rateToBase, amountInBase, method }, allocations)
  }
  await pay(0, 93500, 'ZAR', undefined, daysAgo(68), 'Cash')
  await pay(1, 132000, 'ZAR', undefined, daysAgo(65), 'Bank transfer')
  await pay(2, 30000, 'ZAR', undefined, daysAgo(69), 'Mobile money')
  await pay(2, 19500, 'ZAR', undefined, daysAgo(50), 'Cash')
  await pay(3, 5000, 'USD', 18.2, daysAgo(34), 'Cash')
  await pay(0, 66000, 'ZAR', undefined, daysAgo(30), 'Cash')
  await pay(4, 50000, 'ZAR', undefined, daysAgo(33), 'Mobile money')
  await pay(2, 100000, 'ZAR', undefined, daysAgo(5), 'Bank transfer')
}
