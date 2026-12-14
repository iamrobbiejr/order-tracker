// IndexedDB implementation of the Repository, built on Dexie.
import type { Table } from 'dexie'
import { amountDue, paidToOrder } from '../domain/calc'
import type { DraftAllocation } from '../domain/allocate'
import type { Adjustment, BaseRecord, Client, Item, Order, Payment, Settings, Shipment, ShipmentCost, ShipmentStatus } from '../domain/types'
import { TABLES, type TableName, TrackerDB } from './db'
import type { CancelOptions, Draft, Repository, Snapshot } from './repository'

const now = () => new Date().toISOString()
const live = <T extends { deletedAt?: string }>(rows: T[]) => rows.filter((r) => !r.deletedAt)

export class DexieRepository implements Repository {
  readonly db: TrackerDB
  constructor(dbName: string) {
    this.db = new TrackerDB(dbName)
  }

  /** Insert or update a record, keeping createdAt and refreshing updatedAt. */
  private async upsert<T extends BaseRecord, I>(table: Table<T, string, I>, draft: Draft<T>): Promise<string> {
    const stamp = now()
    const id = draft.id ?? crypto.randomUUID()
    const existing = draft.id ? await table.get(id) : undefined
    const record = { ...existing, ...draft, id, createdAt: existing?.createdAt ?? stamp, updatedAt: stamp }
    await table.put(record as unknown as I)
    return id
  }

  private async softDelete<T extends BaseRecord, I>(table: Table<T, string, I>, ids: string[]) {
    const stamp = now()
    for (const id of ids) {
      await table.update(id, { deletedAt: stamp, updatedAt: stamp } as never)
    }
  }

  async snapshot(): Promise<Snapshot> {
    const db = this.db
    return db.transaction('r', TABLES.filter((t) => t !== 'photos').map((t) => db.table(t)), async () => {
      const [settings, clients, shipments, shipmentCosts, orders, adjustments, items, payments, allocations] =
        await Promise.all([
          db.settings.get('settings'),
          db.clients.toArray(),
          db.shipments.toArray(),
          db.shipmentCosts.toArray(),
          db.orders.toArray(),
          db.adjustments.toArray(),
          db.items.toArray(),
          db.payments.toArray(),
          db.allocations.toArray(),
        ])
      return {
        settings,
        clients: live(clients).sort((a, b) => a.name.localeCompare(b.name)),
        shipments: live(shipments).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate) || b.createdAt.localeCompare(a.createdAt)),
        shipmentCosts: live(shipmentCosts),
        orders: live(orders),
        adjustments: live(adjustments),
        items: live(items),
        payments: live(payments).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
        allocations: live(allocations),
      }
    })
  }

  // ---------- Settings ----------
  getSettings() {
    return this.db.settings.get('settings')
  }
  async saveSettings(settings: Settings) {
    await this.db.settings.put({ ...settings, updatedAt: now() })
  }
  async updateSettings(patch: Partial<Settings>) {
    await this.db.settings.update('settings', { ...patch, updatedAt: now() })
  }

  // ---------- Clients ----------
  saveClient(client: Draft<Client>) {
    return this.upsert(this.db.clients, client)
  }
  async deleteClient(id: string) {
    const orders = live(await this.db.orders.where('clientId').equals(id).toArray())
    const payments = live(await this.db.payments.where('clientId').equals(id).toArray())
    if (orders.length || payments.length) {
      throw new Error('This client has orders or payments. Delete those first.')
    }
    await this.softDelete(this.db.clients, [id])
  }

  // ---------- Shipments ----------
  saveShipment(shipment: Draft<Shipment>) {
    return this.upsert(this.db.shipments, shipment)
  }
  async deleteShipment(id: string) {
    const orders = live(await this.db.orders.where('shipmentId').equals(id).toArray())
    if (orders.length) throw new Error('This shipment still has orders. Delete or move them first.')
    await this.db.transaction('rw', this.db.shipments, this.db.shipmentCosts, async () => {
      const costs = live(await this.db.shipmentCosts.where('shipmentId').equals(id).toArray())
      await this.softDelete(this.db.shipmentCosts, costs.map((c) => c.id))
      await this.softDelete(this.db.shipments, [id])
    })
  }
  async setShipmentStatus(id: string, status: ShipmentStatus) {
    await this.db.transaction('rw', this.db.shipments, this.db.orders, async () => {
      const stamp = now()
      await this.db.shipments.update(id, { status, updatedAt: stamp })
      const orders = live(await this.db.orders.where('shipmentId').equals(id).toArray())
      for (const o of orders) {
        if (o.statusOverridden || o.status === 'cancelled') continue
        await this.db.orders.update(o.id, { status, updatedAt: stamp })
      }
    })
  }

  saveCost(cost: Draft<ShipmentCost>) {
    return this.upsert(this.db.shipmentCosts, cost)
  }
  deleteCost(id: string) {
    return this.softDelete(this.db.shipmentCosts, [id])
  }

  // ---------- Orders ----------
  saveOrder(order: Draft<Order>) {
    return this.upsert(this.db.orders, order)
  }
  async deleteOrder(id: string) {
    const db = this.db
    await db.transaction('rw', [db.orders, db.allocations, db.items, db.adjustments], async () => {
      // Releasing allocations turns any money paid into client credit.
      const allocs = live(await db.allocations.where('orderId').equals(id).toArray())
      const items = live(await db.items.where('orderId').equals(id).toArray())
      const adjs = live(await db.adjustments.where('orderId').equals(id).toArray())
      await this.softDelete(db.allocations, allocs.map((a) => a.id))
      await this.softDelete(db.items, items.map((i) => i.id))
      await this.softDelete(db.adjustments, adjs.map((a) => a.id))
      await this.softDelete(db.orders, [id])
    })
  }
  async setOrderStatus(id: string, status: Exclude<Order['status'], 'cancelled'>) {
    await this.db.orders.update(id, { status, statusOverridden: true, cancelledStage: undefined, updatedAt: now() })
  }

  async cancelOrder(id: string, options: CancelOptions) {
    const db = this.db
    await db.transaction('rw', [db.orders, db.allocations, db.adjustments, db.payments], async () => {
      const order = await db.orders.get(id)
      if (!order) throw new Error('Order not found')
      const stamp = now()
      const allocs = live(await db.allocations.where('orderId').equals(id).toArray())
      if (options.stage === 'before_purchase') {
        // The deposit goes back to the client: first as credit, then optionally refunded.
        await this.softDelete(db.allocations, allocs.map((a) => a.id))
        const refund = options.refund
        for (const line of refund?.lines ?? []) {
          await this.upsert(db.payments, {
            clientId: order.clientId,
            date: refund?.date ?? options.date,
            amountReceived: -line.amount,
            currencyReceived: line.currency,
            rateToBase: line.rateToBase,
            amountInBase: -line.amountInBase,
            method: refund?.method ?? 'Cash',
            note: 'Refund: order cancelled before purchase',
          })
        }
      } else {
        // After purchase: deposit kept, unpaid balance written off.
        const adjs = live(await db.adjustments.where('orderId').equals(id).toArray())
        const balance = amountDue(order, adjs) - paidToOrder(id, allocs)
        if (balance > 0) {
          await this.upsert(db.adjustments, {
            orderId: id,
            kind: 'write_off',
            amount: balance,
            date: options.date,
            note: 'Cancelled after purchase: deposit kept, balance written off',
          })
        }
      }
      await db.orders.update(id, { status: 'cancelled', cancelledStage: options.stage, statusOverridden: true, updatedAt: stamp })
    })
  }

  addAdjustment(adjustment: Draft<Adjustment>) {
    return this.upsert(this.db.adjustments, adjustment)
  }
  deleteAdjustment(id: string) {
    return this.softDelete(this.db.adjustments, [id])
  }

  // ---------- Items and photos ----------
  async saveItem(item: Draft<Item>, photo?: { blob: Blob; width: number; height: number }) {
    const db = this.db
    return db.transaction('rw', db.items, db.photos, async () => {
      let photoId = item.photoId
      if (photo) {
        photoId = await this.upsert(db.photos, { ...photo, bytes: photo.blob.size })
      }
      return this.upsert(db.items, { ...item, photoId })
    })
  }
  async deleteItem(id: string) {
    const item = await this.db.items.get(id)
    if (item?.photoId) await this.db.photos.delete(item.photoId) // photos are large: remove for real
    await this.softDelete(this.db.items, [id])
  }
  getPhoto(id: string) {
    return this.db.photos.get(id)
  }

  // ---------- Payments ----------
  async savePayment(payment: Draft<Payment>, allocations: DraftAllocation[]) {
    const db = this.db
    return db.transaction('rw', db.payments, db.allocations, async () => {
      const id = await this.upsert(db.payments, payment)
      const old = live(await db.allocations.where('paymentId').equals(id).toArray())
      await this.softDelete(db.allocations, old.map((a) => a.id))
      for (const a of allocations) {
        if (a.amountInPaymentCurrency === 0) continue
        await this.upsert(db.allocations, { ...a, paymentId: id })
      }
      return id
    })
  }
  async deletePayment(id: string) {
    const db = this.db
    await db.transaction('rw', db.payments, db.allocations, async () => {
      const allocs = live(await db.allocations.where('paymentId').equals(id).toArray())
      await this.softDelete(db.allocations, allocs.map((a) => a.id))
      await this.softDelete(db.payments, [id])
    })
  }
  async addAllocations(rows: (DraftAllocation & { paymentId: string })[]) {
    await this.db.transaction('rw', this.db.allocations, async () => {
      for (const r of rows) await this.upsert(this.db.allocations, r)
    })
  }

  // ---------- Backup ----------
  async exportTables() {
    const out: Record<string, unknown[]> = {}
    for (const t of TABLES) out[t] = await this.db.table(t).toArray()
    return out
  }
  async importTables(data: Record<string, unknown[]>) {
    const db = this.db
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) {
        await db.table(t).clear()
        const rows = data[t as TableName]
        if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows)
      }
    })
  }
  async eraseAll() {
    const db = this.db
    await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
      for (const t of TABLES) await db.table(t).clear()
    })
  }
}
