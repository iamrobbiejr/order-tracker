// Dexie schema. Only files in src/data may import this module.
import Dexie, { type EntityTable } from 'dexie'
import type {
  Adjustment, Allocation, Client, Item, Order, Payment, Photo, Settings, Shipment, ShipmentCost,
} from '../domain/types'

export const SCHEMA_VERSION = 1
export const REAL_DB = 'order-tracker'
export const DEMO_DB = 'order-tracker-demo'
const DEMO_FLAG = 'order-tracker:demo'

export function isDemoMode(): boolean {
  try {
    return localStorage.getItem(DEMO_FLAG) === '1'
  } catch {
    return false
  }
}

export function setDemoMode(on: boolean) {
  if (on) localStorage.setItem(DEMO_FLAG, '1')
  else localStorage.removeItem(DEMO_FLAG)
}

export class TrackerDB extends Dexie {
  settings!: EntityTable<Settings, 'id'>
  clients!: EntityTable<Client, 'id'>
  shipments!: EntityTable<Shipment, 'id'>
  shipmentCosts!: EntityTable<ShipmentCost, 'id'>
  orders!: EntityTable<Order, 'id'>
  adjustments!: EntityTable<Adjustment, 'id'>
  items!: EntityTable<Item, 'id'>
  photos!: EntityTable<Photo, 'id'>
  payments!: EntityTable<Payment, 'id'>
  allocations!: EntityTable<Allocation, 'id'>

  constructor(name: string) {
    super(name)
    // Never edit a version block once released: add a new version with an upgrade instead.
    this.version(1).stores({
      settings: 'id',
      clients: 'id, name, updatedAt',
      shipments: 'id, purchaseDate, status, updatedAt',
      shipmentCosts: 'id, shipmentId',
      orders: 'id, shipmentId, clientId, status, updatedAt',
      adjustments: 'id, orderId',
      items: 'id, orderId',
      photos: 'id',
      payments: 'id, clientId, date',
      allocations: 'id, paymentId, orderId',
    })
  }
}

export const TABLES = [
  'settings', 'clients', 'shipments', 'shipmentCosts', 'orders', 'adjustments', 'items', 'photos', 'payments', 'allocations',
] as const
export type TableName = (typeof TABLES)[number]
