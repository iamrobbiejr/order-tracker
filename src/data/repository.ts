// The storage contract. The UI depends only on this interface, so a fork can replace
// the IndexedDB implementation with Supabase, PocketBase or a REST API.
import type { DraftAllocation } from '../domain/allocate'
import type { RefundLine } from '../domain/calc'
import type {
  Adjustment, Allocation, CancelledStage, Client, Item, Order, OrderStatus, Payment, Photo, Settings,
  Shipment, ShipmentCost, ShipmentStatus,
} from '../domain/types'

/** Fields a caller supplies; the repository fills id and timestamps. */
export type Draft<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string }

/** Every live (not deleted) record except photo blobs. Screens compute summaries from this. */
export interface Snapshot {
  settings?: Settings
  clients: Client[]
  shipments: Shipment[]
  shipmentCosts: ShipmentCost[]
  orders: Order[]
  adjustments: Adjustment[]
  items: Item[]
  payments: Payment[]
  allocations: Allocation[]
}

export interface CancelOptions {
  stage: CancelledStage
  /** Before purchase only: refund the released money as negative payments (one per currency). */
  refund?: { date: string; method: string; lines: RefundLine[] }
  /** After purchase only: date of the write-off. */
  date: string
}

export interface Repository {
  snapshot(): Promise<Snapshot>

  getSettings(): Promise<Settings | undefined>
  saveSettings(settings: Settings): Promise<void>
  updateSettings(patch: Partial<Settings>): Promise<void>

  saveClient(client: Draft<Client>): Promise<string>
  deleteClient(id: string): Promise<void>

  saveShipment(shipment: Draft<Shipment>): Promise<string>
  deleteShipment(id: string): Promise<void>
  setShipmentStatus(id: string, status: ShipmentStatus): Promise<void>

  saveCost(cost: Draft<ShipmentCost>): Promise<string>
  deleteCost(id: string): Promise<void>

  saveOrder(order: Draft<Order>): Promise<string>
  deleteOrder(id: string): Promise<void>
  setOrderStatus(id: string, status: Exclude<OrderStatus, 'cancelled'>): Promise<void>
  cancelOrder(id: string, options: CancelOptions): Promise<void>

  addAdjustment(adjustment: Draft<Adjustment>): Promise<string>
  deleteAdjustment(id: string): Promise<void>

  saveItem(item: Draft<Item>, photo?: { blob: Blob; width: number; height: number }): Promise<string>
  deleteItem(id: string): Promise<void>
  getPhoto(id: string): Promise<Photo | undefined>

  /** Saves a payment and replaces its allocations. */
  savePayment(payment: Draft<Payment>, allocations: DraftAllocation[]): Promise<string>
  deletePayment(id: string): Promise<void>
  /** Adds allocations from existing payments (using a client's credit). */
  addAllocations(rows: (DraftAllocation & { paymentId: string })[]): Promise<void>

  exportTables(): Promise<Record<string, unknown[]>>
  importTables(data: Record<string, unknown[]>): Promise<void>
  eraseAll(): Promise<void>
}
