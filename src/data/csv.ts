// CSV exports of orders, payments and shipments. Photos are never included.
import { summariseOrders, summariseShipment } from '../domain/calc'
import { toInputString } from '../domain/money'
import { STATUS_LABELS, PAY_STATUS_LABELS, COST_LABELS } from '../domain/types'
import type { Snapshot } from './repository'

function cell(v: unknown): string {
  let s = v === undefined || v === null ? '' : String(v)
  // Stop spreadsheet formula injection from names or notes.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
function toCsv(rows: unknown[][]): string {
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export function ordersCsv(s: Snapshot): string {
  const clients = new Map(s.clients.map((c) => [c.id, c]))
  const shipments = new Map(s.shipments.map((x) => [x.id, x]))
  const rows: unknown[][] = [[
    'Shipment', 'Purchase date', 'Client', 'Currency', 'Cart total', 'Fee', 'Discount', 'Amount due', 'Paid', 'Balance', 'Payment status', 'Order status', 'Notes',
  ]]
  for (const o of summariseOrders(s.orders, s.adjustments, s.allocations)) {
    const sh = shipments.get(o.order.shipmentId)
    rows.push([
      sh?.name, sh?.purchaseDate, clients.get(o.order.clientId)?.name, sh?.currency,
      toInputString(o.order.cartTotal), toInputString(o.order.feeAmount), toInputString(o.order.discountAmount),
      toInputString(o.due), toInputString(o.paid), toInputString(o.balance), PAY_STATUS_LABELS[o.status],
      STATUS_LABELS[o.order.status], o.order.notes,
    ])
  }
  return toCsv(rows)
}

export function paymentsCsv(s: Snapshot, baseCurrency: string): string {
  const clients = new Map(s.clients.map((c) => [c.id, c]))
  const rows: unknown[][] = [['Date', 'Client', 'Type', 'Amount', 'Currency', 'Rate to base', `Amount in ${baseCurrency}`, 'Method', 'Note']]
  for (const p of s.payments) {
    rows.push([
      p.date, clients.get(p.clientId)?.name, p.amountReceived < 0 ? 'Refund' : 'Payment', toInputString(p.amountReceived),
      p.currencyReceived, p.rateToBase ?? '', toInputString(p.amountInBase), p.method, p.note,
    ])
  }
  return toCsv(rows)
}

export function shipmentsCsv(s: Snapshot): string {
  const orders = summariseOrders(s.orders, s.adjustments, s.allocations)
  const rows: unknown[][] = [['Name', 'Platform', 'Purchase date', 'Currency', 'Status', 'Billed', 'Costs', 'Profit', 'Still owed', 'Cost lines']]
  for (const sh of s.shipments) {
    const sum = summariseShipment(sh, orders, s.shipmentCosts)
    const lines = s.shipmentCosts
      .filter((c) => c.shipmentId === sh.id)
      .map((c) => `${COST_LABELS[c.kind]}: ${c.currency} ${toInputString(c.amount)}`)
      .join('; ')
    rows.push([
      sh.name, sh.platform, sh.purchaseDate, sh.currency, STATUS_LABELS[sh.status], toInputString(sum.billed),
      toInputString(sum.costs), toInputString(sum.profit), toInputString(sum.stillOwed), lines,
    ])
  }
  return toCsv(rows)
}
