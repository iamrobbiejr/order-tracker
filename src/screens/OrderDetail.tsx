import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { repo } from '../data'
import { useSnapshot } from '../app/useSnapshot'
import { maxPartialCancel, refundLinesForOrder, summariseOrders } from '../domain/calc'
import { formatMoney, parseMoney } from '../domain/money'
import { SHIPMENT_STATUSES, STATUS_LABELS, type AdjustmentKind, type Item } from '../domain/types'
import { compressPhoto } from '../lib/photo'
import { formatDate, today } from '../lib/platform'
import { Card, ConfirmSheet, EmptyState, Header, Kv, Loading, Money, MoneyField, PayPill, Segmented, SelectField, Sheet, StatusPill, TextField } from '../ui/components'
import { IconCamera, IconEdit } from '../ui/icons'
import { useSafe } from '../ui/toastContext'

export function OrderDetail() {
  const { id = '' } = useParams()
  const snap = useSnapshot()
  const navigate = useNavigate()
  const safe = useSafe()
  const [itemSheet, setItemSheet] = useState<Item | 'new' | null>(null)
  const [adjSheet, setAdjSheet] = useState(false)
  const [cancelSheet, setCancelSheet] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  if (!snap) return (<><Header title="Order" back /><Loading /></>)
  const order = snap.orders.find((o) => o.id === id)
  if (!order) return (<><Header title="Order" back /><main className="main"><EmptyState emoji="🔍" title="Order not found" /></main></>)

  const shipment = snap.shipments.find((s) => s.id === order.shipmentId)
  const client = snap.clients.find((c) => c.id === order.clientId)
  const cur = shipment?.currency ?? ''
  const adjustments = snap.adjustments.filter((a) => a.orderId === id)
  const [sum] = summariseOrders([order], adjustments, snap.allocations)
  const items = snap.items.filter((i) => i.orderId === id)
  const allocs = snap.allocations.filter((a) => a.orderId === id)
  const paymentById = new Map(snap.payments.map((p) => [p.id, p]))
  const cancelled = order.status === 'cancelled'

  return (
    <>
      <Header
        title={client?.name ?? 'Order'}
        sub={shipment ? `${shipment.name} · ${formatDate(shipment.purchaseDate)}` : undefined}
        back
        action={<Link className="icon-btn" aria-label="Edit order" to={`/orders/${id}/edit`}><IconEdit /></Link>}
      />
      <main className="main">
        <Card>
          <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
            <StatusPill status={order.status} />
            {!cancelled && <PayPill status={sum.status} />}
            {order.cancelledStage && <span className="pill pill-grey">{order.cancelledStage === 'before_purchase' ? 'Before purchase' : 'After purchase'}</span>}
          </div>
          <Kv label="Cart total"><Money amount={order.cartTotal} currency={cur} /></Kv>
          <Kv label={`Service fee${order.feeOverridden ? ' (set by hand)' : ` (${order.feeBps / 100}%)`}`}><Money amount={order.feeAmount} currency={cur} /></Kv>
          {order.discountAmount > 0 && <Kv label="Discount"><Money amount={-order.discountAmount} currency={cur} /></Kv>}
          {adjustments.map((a) => (
            <Kv key={a.id} label={<button className="btn-ghost" style={{ border: 0, background: 'none', padding: 0, color: 'var(--teal-dark)', textDecoration: 'underline', cursor: 'pointer' }} onClick={() => safe(() => repo.deleteAdjustment(a.id), 'Adjustment removed')} aria-label={`Remove adjustment ${a.note ?? ''}`}>{a.kind === 'write_off' ? 'Written off' : a.kind === 'partial_cancel' ? 'Items cancelled' : 'Adjustment'} ✕</button>}>
              <Money amount={-a.amount} currency={cur} />
            </Kv>
          ))}
          <Kv label="Amount due" total><Money amount={sum.due} currency={cur} /></Kv>
          <Kv label="Paid"><Money amount={sum.paid} currency={cur} /></Kv>
          <Kv label="Balance" total><Money amount={sum.balance} currency={cur} className={sum.balance > 0 ? 'owed' : 'okc'} /></Kv>
        </Card>

        {!cancelled && (
          <div className="btn-row">
            <Link to={`/payments/new?client=${order.clientId}&order=${id}`} className="btn btn-primary">Record payment</Link>
          </div>
        )}

        <Card className="stack">
          {!cancelled ? (
            <SelectField
              label="Status of this order"
              value={order.status as (typeof SHIPMENT_STATUSES)[number]}
              onChange={(s) => safe(() => repo.setOrderStatus(id, s), `Marked ${STATUS_LABELS[s]}`)}
              options={SHIPMENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
              hint={order.statusOverridden ? 'Changed by hand: moving the whole shipment will not change this order.' : 'Follows the shipment.'}
            />
          ) : (
            <button className="btn btn-secondary" onClick={() => safe(() => repo.setOrderStatus(id, shipment?.status ?? 'not_purchased'), 'Order restored')}>Undo cancel (keep adjustments)</button>
          )}
          {!cancelled && <button className="btn btn-ghost btn-small" onClick={() => setCancelSheet(true)}>Cancel this order</button>}
        </Card>

        <div className="between"><h2 className="section-title">Items and photos</h2></div>
        <Card>
          {items.length === 0 && <p className="muted small">Optional: add the WhatsApp screenshots or a note of what they picked.</p>}
          {items.map((it) => (
            <button key={it.id} className="list-row" style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--line)', textAlign: 'left', cursor: 'pointer' }} onClick={() => setItemSheet(it)}>
              <Thumb photoId={it.photoId} />
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{it.description || 'Photo'}</div>
                {it.notes && <div className="caption muted">{it.notes}</div>}
              </div>
            </button>
          ))}
          <button className="btn btn-secondary" style={{ marginTop: 12 }} onClick={() => setItemSheet('new')}><IconCamera /> Add item or photo</button>
        </Card>

        <h2 className="section-title">Payments to this order</h2>
        <Card>
          {allocs.length === 0 && <p className="muted small">No payments yet.</p>}
          {allocs.map((a) => {
            const p = paymentById.get(a.paymentId)
            return (
              <Link key={a.id} to={`/payments/${a.paymentId}/edit`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{p ? formatDate(p.date) : ''} · {p?.method}</div>
                  {p && p.currencyReceived !== cur && <div className="caption muted">{formatMoney(a.amountInPaymentCurrency, p.currencyReceived)} at {a.rate}</div>}
                </div>
                <Money amount={a.amountInOrderCurrency} currency={cur} className="okc" />
              </Link>
            )
          })}
        </Card>

        {order.notes && <Card><div className="small muted">Notes</div><p style={{ whiteSpace: 'pre-wrap' }}>{order.notes}</p></Card>}
        {!cancelled && <button className="btn btn-ghost" onClick={() => setAdjSheet(true)}>Lower the amount due (items cancelled, write-off)</button>}
        <button className="btn btn-ghost" onClick={() => setConfirmDelete(true)}>Delete order</button>
      </main>

      <ItemSheet key={itemSheet === 'new' ? 'new' : (itemSheet?.id ?? 'none')} open={itemSheet !== null} item={itemSheet === 'new' ? undefined : (itemSheet ?? undefined)} orderId={id} onClose={() => setItemSheet(null)} />
      <AdjustmentSheet open={adjSheet} onClose={() => setAdjSheet(false)} orderId={id} currency={cur} due={sum.due} paid={sum.paid} />
      <CancelSheet open={cancelSheet} onClose={() => setCancelSheet(false)} orderId={id} beforePurchase={order.status === 'not_purchased'} paid={sum.paid} balance={sum.balance} currency={cur} />
      <ConfirmSheet
        open={confirmDelete}
        title="Delete this order?"
        text={sum.paid > 0 ? `Money already paid (${formatMoney(sum.paid, cur)}) will become ${client?.name}'s credit. To keep a record, cancel the order instead.` : 'The order and its items will be removed.'}
        confirmLabel="Delete order"
        danger
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await safe(() => repo.deleteOrder(id), 'Order deleted')
          setConfirmDelete(false)
          navigate(shipment ? `/shipments/${shipment.id}` : '/', { replace: true })
        }}
      />
    </>
  )
}

function usePhotoUrl(photoId?: string): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!photoId) return
    let u: string | undefined
    let alive = true
    void repo.getPhoto(photoId).then((p) => {
      if (p && alive) {
        u = URL.createObjectURL(p.blob)
        setUrl(u)
      }
    })
    return () => {
      alive = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [photoId])
  return url
}

function Thumb({ photoId }: { photoId?: string }) {
  const url = usePhotoUrl(photoId)
  if (!photoId) return <span className="thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-hidden="true">🛍️</span>
  return url ? <img className="thumb" src={url} alt="" /> : <span className="thumb" />
}

function ItemSheet({ open, item, orderId, onClose }: { open: boolean; item?: Item; orderId: string; onClose: () => void }) {
  const safe = useSafe()
  const [description, setDescription] = useState(item?.description ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [photo, setPhoto] = useState<{ blob: Blob; width: number; height: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const existingUrl = usePhotoUrl(item?.photoId)
  const previewUrl = useMemo(() => (photo ? URL.createObjectURL(photo.blob) : undefined), [photo])
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  async function pick(file?: File) {
    if (!file) return
    setBusy(true)
    const p = await safe(() => compressPhoto(file))
    if (p) setPhoto(p)
    setBusy(false)
  }

  return (
    <Sheet open={open} onClose={onClose} title={item ? 'Item' : 'Add item or photo'}>
      {(previewUrl ?? existingUrl) && <img className="photo-full" src={previewUrl ?? existingUrl} alt="Item photo" />}
      <label className="btn btn-secondary">
        <IconCamera /> {busy ? 'Shrinking photo…' : item?.photoId || photo ? 'Change photo' : 'Choose photo or screenshot'}
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <TextField label="What is it? (optional)" value={description} onChange={setDescription} placeholder="e.g. Black dress" />
      <TextField label="Size or colour (optional)" value={notes} onChange={setNotes} placeholder="e.g. Size M, black" />
      <button
        className="btn btn-primary"
        disabled={busy || (!description.trim() && !photo && !item)}
        onClick={async () => {
          const ok = await safe(() => repo.saveItem({ ...(item ?? {}), id: item?.id, orderId, description: description.trim(), notes: notes.trim() || undefined }, photo ?? undefined), 'Item saved')
          if (ok) onClose()
        }}
      >
        Save item
      </button>
      {item && <button className="btn btn-danger" onClick={() => safe(() => repo.deleteItem(item.id), 'Item removed').then(onClose)}>Remove item</button>}
    </Sheet>
  )
}

function AdjustmentSheet({ open, onClose, orderId, currency, due, paid }: { open: boolean; onClose: () => void; orderId: string; currency: string; due: number; paid: number }) {
  const safe = useSafe()
  const [kind, setKind] = useState<AdjustmentKind>('partial_cancel')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const max = kind === 'partial_cancel' ? maxPartialCancel(due, paid) : due - paid
  return (
    <Sheet open={open} onClose={onClose} title="Lower the amount due">
      <Segmented label="Why?" value={kind} onChange={setKind} options={[{ value: 'partial_cancel', label: 'Items cancelled' }, { value: 'write_off', label: 'Write off' }, { value: 'other', label: 'Other' }]} />
      <p className="small muted">
        {kind === 'partial_cancel' && 'Some items were cancelled after you bought them. Items already bought keep their deposit, so this cannot go below what the client has paid.'}
        {kind === 'write_off' && 'You have given up on part of what is owed. It leaves Billed and Profit.'}
        {kind === 'other' && 'Any other reason to lower what the client owes.'}
      </p>
      <MoneyField label="Amount" currency={currency} value={amount} onChange={(v) => { setAmount(v); setError('') }} hint={`At most ${formatMoney(Math.max(0, max), currency)}`} error={error} />
      <TextField label="Note (optional)" value={note} onChange={setNote} />
      <button
        className="btn btn-primary"
        onClick={async () => {
          const a = parseMoney(amount)
          if (a === null || a <= 0) return setError('Enter an amount.')
          if (a > max) return setError(`This can be at most ${formatMoney(Math.max(0, max), currency)}.`)
          const ok = await safe(() => repo.addAdjustment({ orderId, kind, amount: a, date: today(), note: note.trim() || undefined }), 'Amount due lowered')
          if (ok) {
            setAmount('')
            setNote('')
            onClose()
          }
        }}
      >
        Save
      </button>
    </Sheet>
  )
}

function CancelSheet({ open, onClose, orderId, beforePurchase, paid, balance, currency }: { open: boolean; onClose: () => void; orderId: string; beforePurchase: boolean; paid: number; balance: number; currency: string }) {
  const snap = useSnapshot()
  const safe = useSafe()
  const [stage, setStage] = useState<'before_purchase' | 'after_purchase'>(beforePurchase ? 'before_purchase' : 'after_purchase')
  const [money, setMoney] = useState<'refund' | 'credit'>('refund')
  const [method, setMethod] = useState('Cash')
  if (!snap) return null
  const lines = refundLinesForOrder(orderId, snap.allocations, snap.payments)
  return (
    <Sheet open={open} onClose={onClose} title="Cancel this order">
      <Segmented label="When was it cancelled?" value={stage} onChange={setStage} options={[{ value: 'before_purchase', label: 'Before I bought it' }, { value: 'after_purchase', label: 'After I bought it' }]} />
      {stage === 'before_purchase' ? (
        <>
          <p className="small">The order leaves your billed totals and profit.</p>
          {paid > 0 && (
            <>
              <Segmented label={`The client paid ${formatMoney(paid, currency)}. What happens to it?`} value={money} onChange={setMoney} options={[{ value: 'refund', label: 'I refund it' }, { value: 'credit', label: 'Keep as credit' }]} />
              {money === 'refund' && (
                <>
                  <p className="small muted">Refund: {lines.map((l) => formatMoney(l.amount, l.currency)).join(' + ')}</p>
                  <SelectField label="Refunded by" value={method} onChange={setMethod} options={['Cash', 'Bank transfer', 'Mobile money', 'Other'].map((m) => ({ value: m, label: m }))} />
                </>
              )}
            </>
          )}
        </>
      ) : (
        <p className="small">
          The client's deposit is kept{paid > 0 ? ` (${formatMoney(paid, currency)})` : ''}
          {balance > 0 ? ` and the rest (${formatMoney(balance, currency)}) is written off.` : '.'} The cost of the items stays in the shipment.
        </p>
      )}
      <button
        className="btn btn-danger"
        onClick={async () => {
          await safe(
            () =>
              repo.cancelOrder(orderId, {
                stage,
                date: today(),
                refund: stage === 'before_purchase' && money === 'refund' && paid > 0 ? { date: today(), method, lines } : undefined,
              }),
            'Order cancelled',
          )
          onClose()
        }}
      >
        Cancel order
      </button>
    </Sheet>
  )
}
