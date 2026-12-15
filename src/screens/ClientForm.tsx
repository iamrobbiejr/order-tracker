import { useState } from 'react'
import type { Snapshot } from '../data'
import type { Client } from '../domain/types'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { repo } from '../data'
import { useSnapshot } from '../app/useSnapshot'
import { BusyButton, Card, ConfirmSheet, EmptyState, Header, Loading, TextArea, TextField } from '../ui/components'
import { IconSearch } from '../ui/icons'
import { showFirstError } from '../lib/feedback'
import { useSafe, useSave } from '../ui/toastContext'

export function ClientForm() {
  const { id } = useParams()
  const snap = useSnapshot()
  if (!snap) return (<><Header title="Client" back /><Loading /></>)
  const existing = id ? snap.clients.find((c) => c.id === id) : undefined
  if (id && !existing) return (<><Header title="Client" back /><main className="main"><EmptyState icon={<IconSearch />} title="Client not found" /></main></>)
  return <ClientFormInner key={id ?? 'new'} snap={snap} existing={existing} />
}

function ClientFormInner({ snap, existing }: { snap: Snapshot; existing?: Client }) {
  const id = existing?.id
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const safe = useSafe()
  const { save: submit, busy } = useSave()
  const [name, setName] = useState(existing?.name ?? '')
  const [phone, setPhone] = useState(existing?.phone ?? '')
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Please enter a name or nickname.')
      return showFirstError()
    }
    const duplicate = snap.clients.find((c) => c.id !== id && c.name.trim().toLowerCase() === name.trim().toLowerCase())
    if (duplicate && !error) {
      setError(`You already have a client called ${duplicate.name}. Tap Save again to add another one.`)
      return showFirstError()
    }
    const newId = await submit(() => repo.saveClient({ ...(existing ?? {}), id, name: name.trim(), phone: phone.trim() || undefined, notes: notes.trim() || undefined }), 'Client saved')
    if (!newId) return
    // Coming from the order form: go back there with the new client picked.
    const returnTo = params.get('return')
    if (returnTo) navigate(`${returnTo}${returnTo.includes('?') ? '&' : '?'}client=${newId}`, { replace: true })
    else navigate(`/clients/${newId}`, { replace: true })
  }

  return (
    <>
      <Header title={existing ? 'Edit client' : 'New client'} back />
      <main className="main">
        <form className="stack" onSubmit={save} noValidate>
          <Card className="stack">
            <TextField label="Name or nickname" value={name} onChange={(v) => { setName(v); setError('') }} error={error} autoComplete="off" autoFocus={!existing} />
            <TextField label="Phone (optional)" type="tel" inputMode="tel" value={phone} onChange={setPhone} hint="Used to send statements on WhatsApp. Include the country code, e.g. +27..." />
            <TextArea label="Notes (optional)" value={notes} onChange={setNotes} hint="Sizes, address, anything useful" />
          </Card>
          <BusyButton busy={busy}>Save client</BusyButton>
          {existing && <button type="button" className="btn btn-ghost" onClick={() => setConfirm(true)}>Delete client</button>}
        </form>
      </main>
      <ConfirmSheet
        open={confirm}
        title={`Delete ${existing?.name ?? 'client'}?`}
        text="You can only delete a client who has no orders or payments."
        confirmLabel="Delete"
        danger
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          const ok = await safe(() => repo.deleteClient(id ?? '').then(() => true), 'Client deleted')
          setConfirm(false)
          if (ok) navigate('/clients', { replace: true })
        }}
      />
    </>
  )
}
