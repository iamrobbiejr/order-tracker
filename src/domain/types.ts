// The data model. Money is always an integer in minor units (cents).
// Percentages are basis points (10% = 1000). Rates are plain numbers.

export type ISODate = string // "2026-12-14"
export type ISODateTime = string // full ISO timestamp
export type CurrencyCode = string // ISO 4217, e.g. "ZAR"

export interface BaseRecord {
  id: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
  deletedAt?: ISODateTime
}

export const ORDER_STATUSES = [
  'not_purchased',
  'purchased',
  'in_transit',
  'in_storage',
  'delivered',
  'cancelled',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type ShipmentStatus = Exclude<OrderStatus, 'cancelled'>
export const SHIPMENT_STATUSES: ShipmentStatus[] = [
  'not_purchased',
  'purchased',
  'in_transit',
  'in_storage',
  'delivered',
]

export const STATUS_LABELS: Record<OrderStatus, string> = {
  not_purchased: 'Not yet purchased',
  purchased: 'Purchased',
  in_transit: 'In transit',
  in_storage: 'In storage',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export type CancelledStage = 'before_purchase' | 'after_purchase'
export type DiscountType = 'none' | 'flat' | 'percent'
export type CostKind = 'store' | 'storage' | 'delivery' | 'store_refund' | 'other'
export const COST_LABELS: Record<CostKind, string> = {
  store: 'Paid to store',
  storage: 'Storage fee',
  delivery: 'Courier delivery',
  store_refund: 'Refund from store',
  other: 'Other cost',
}
export type AdjustmentKind = 'partial_cancel' | 'write_off' | 'other'

export interface Settings {
  id: 'settings'
  businessName: string
  pinHash: string
  pinSalt: string
  pinIterations: number
  baseCurrency: CurrencyCode
  favouriteCurrencies: CurrencyCode[]
  defaultFeeBps: number
  roundingStep: number // minor units: 100, 500 or 1000
  relockMinutes: number // 0, 1, 5 or 15
  backupIntervalDays: number
  lastBackupAt?: ISODateTime
  backupEncrypted: boolean
  schemaVersion: number
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface Client extends BaseRecord {
  name: string
  phone?: string
  notes?: string
}

export interface Shipment extends BaseRecord {
  name: string
  platform: string
  currency: CurrencyCode
  purchaseDate: ISODate
  status: ShipmentStatus
  rateToBase?: number // only when currency differs from base
  notes?: string
}

export interface ShipmentCost extends BaseRecord {
  shipmentId: string
  kind: CostKind
  amount: number // negative for store_refund
  currency: CurrencyCode
  rateToShipment: number
  amountInShipmentCurrency: number // frozen at save
  note?: string
}

export interface Order extends BaseRecord {
  shipmentId: string
  clientId: string
  cartTotal: number
  feeBps: number
  feeAmount: number
  feeOverridden: boolean
  discountType: DiscountType
  discountValue: number // minor units if flat, bps if percent
  discountAmount: number // frozen result
  status: OrderStatus
  statusOverridden: boolean
  cancelledStage?: CancelledStage
  notes?: string
}

export interface Adjustment extends BaseRecord {
  orderId: string
  kind: AdjustmentKind
  amount: number // positive lowers amount due
  date: ISODate
  note?: string
}

export interface Item extends BaseRecord {
  orderId: string
  description: string
  notes?: string
  photoId?: string
}

export interface Photo extends BaseRecord {
  blob: Blob
  width: number
  height: number
  bytes: number
}

export interface Payment extends BaseRecord {
  clientId: string
  date: ISODate
  amountReceived: number // negative for a refund
  currencyReceived: CurrencyCode
  rateToBase?: number
  amountInBase: number // frozen at save
  method: string
  note?: string
}

export interface Allocation extends BaseRecord {
  paymentId: string
  orderId: string
  amountInPaymentCurrency: number
  rate: number // payment currency -> order currency
  amountInOrderCurrency: number // frozen at save
}

export type PayStatus = 'paid' | 'part_paid' | 'unpaid'
export const PAY_STATUS_LABELS: Record<PayStatus, string> = {
  paid: 'Paid in full',
  part_paid: 'Part paid',
  unpaid: 'Unpaid',
}
