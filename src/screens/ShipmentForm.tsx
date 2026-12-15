import { useState } from 'react'
import type { Snapshot } from '../data'
import type { Shipment } from '../domain/types'
import { useNavigate, useParams } from 'react-router-dom'
import { repo } from '../data'
import { useSettings } from '../app/settings'
import { useSnapshot } from '../app/useSnapshot'
import { parseMoney, parseRate } from '../domain/money'
import { SHIPMENT_STATUSES, STATUS_LABELS, type ShipmentStatus } from '../domain/types'
import { today } from '../lib/platform'
import { BusyButton, Card, CurrencyField, EmptyState, Header, Loading, MoneyField, SelectField, TextArea, TextField } from '../ui/components'
import { IconSearch } from '../ui/icons'
import { clearErrorOnInput, showFirstError } from '../lib/feedback'
import { useSave } from '../ui/toastContext'

const PLATFORM_SUGGESTIONS = ['Shein', 'Takealot', 'Temu', 'Amazon', 'AliExpress']

export function ShipmentForm() {
  const { id } = useParams()
  const snap = useSnapshot()
  if (!snap) return (<><Header title="Shipment" back /><Loading /></>)
  const existing = id ? snap.shipments.find((s) => s.id === id) : undefined
  if (id && !existing) return (<><Header title="Shipment" back /><main className="main"><EmptyState icon={<IconSearch />} title="Shipment not found" /></main></>)
  return <ShipmentFormInner key={id ?? 'new'} snap={snap} existing={existing} />
}

function ShipmentFormInner({ snap, existing }: { snap: Snapshot; existing?: Shipment }) {
  const settings = useSettings()
  const navigate = useNavigate()
  const { save: submit, busy } = useSave()

  const [name, setName] = useState(existing?.name ?? '')
  const [platform, setPlatform] = useState(existing?.platform ?? 'Shein')
  const [date, setDate] = useState(existing?.purchaseDate ?? today())
  const [currency, setCurrency] = useState(existing?.currency ?? settings.baseCurrency)
  const [rate, setRate] = useState(existing?.rateToBase ? String(existing.rateToBase) : '')
  const [status, setStatus] = useState<ShipmentStatus>(existing?.status ?? 'not_purchased')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [store, setStore] = useState('')
  const [storage, setStorage] = useState('')
  const [delivery, setDelivery] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const pastPlatforms = Array.from(new Set(snap.shipments.map((s) => s.platform.trim()).filter(Boolean)))
  const suggestions = Array.from(new Set([...PLATFORM_SUGGESTIONS, ...pastPlatforms]))
  const needsRate = currency !== settings.baseCurrency

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Give the shipment a name, e.g. "December Shein cart".'
    if (!platform.trim()) errs.platform = 'Which store is this from?'
    const r = needsRate ? parseRate(rate) : undefined
    if (needsRate && !r) errs.rate = `Enter how many ${settings.baseCurrency} one ${currency} is worth.`
    const costs = { store: parseMoney(store || '0'), storage: parseMoney(storage || '0'), delivery: parseMoney(delivery || '0') }
    for (const [k, v] of Object.entries(costs)) if (v === null || v < 0) errs[k] = 'Enter an amount like 150 or 150.50.'
    setErrors(errs)
    if (Object.keys(errs).length) return showFirstError()
    const saved = await submit(async () => {
      const shipmentId = await repo.saveShipment({
        ...(existing ?? {}),
        id: existing?.id,
        name: name.trim(),
        platform: platform.trim(),
        purchaseDate: date,
        currency,
        rateToBase: needsRate ? (r ?? undefined) : undefined,
        status: existing ? existing.status : status,
        notes: notes.trim() || undefined,
      })
      if (!existing) {
        for (const [kind, amount] of Object.entries(costs) as ['store' | 'storage' | 'delivery', number][]) {
          if (amount > 0) await repo.saveCost({ shipmentId, kind, amount, currency, rateToShipment: 1, amountInShipmentCurrency: amount })
        }
      }
      return shipmentId
    }, 'Shipment saved')
    if (saved) navigate(`/shipments/${saved}`, { replace: true })
  }

  return (
    <>
      <Header title={existing ? 'Edit shipment' : 'New shipment'} back />
      <main className="main">
        <form className="stack" onSubmit={save} onInput={clearErrorOnInput(setErrors)} noValidate>
          <Card className="stack">
            <TextField name="name" label="Name" value={name} onChange={setName} error={errors.name} placeholder="e.g. December Shein cart" />
            <TextField name="platform" label="Store" value={platform} onChange={setPlatform} error={errors.platform} list="platforms" hint="Shein, Takealot, Temu or any other store" />
            <datalist id="platforms">{suggestions.map((p) => <option key={p} value={p} />)}</datalist>
            <TextField label="Purchase date" type="date" value={date} onChange={setDate} />
            <CurrencyField label="Currency clients pay in" value={currency} onChange={setCurrency} favourites={settings.favouriteCurrencies} hint="All orders in this shipment use this currency." />
            {needsRate && (
              <TextField name="rate" label={`Rate: 1 ${currency} = ? ${settings.baseCurrency}`} inputMode="decimal" value={rate} onChange={setRate} error={errors.rate} hint="Used to add this shipment to your stats." />
            )}
            {!existing && (
              <SelectField label="Status" value={status} onChange={setStatus} options={SHIPMENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))} />
            )}
          </Card>
          {!existing && (
            <Card className="stack">
              <h2 className="card-title">Costs (optional)</h2>
              <p className="small muted">You can add or change these later. Use the amount you really paid after coupons.</p>
              <MoneyField name="store" label="Paid to the store" currency={currency} value={store} onChange={setStore} error={errors.store} />
              <MoneyField name="storage" label="Storage fee" currency={currency} value={storage} onChange={setStorage} error={errors.storage} />
              <MoneyField name="delivery" label="Courier delivery to you" currency={currency} value={delivery} onChange={setDelivery} error={errors.delivery} />
            </Card>
          )}
          <Card>
            <TextArea label="Notes" value={notes} onChange={setNotes} hint="e.g. coupon used, tracking number" />
          </Card>
          <BusyButton busy={busy}>Save shipment</BusyButton>
        </form>
      </main>
    </>
  )
}
