// Backup and restore: one JSON file, encrypted with a backup password by default.
import { decryptText, encryptText, fromBase64, toBase64, type EncryptedEnvelope } from '../lib/crypto'
import { SCHEMA_VERSION } from './db'
import { repo } from './index'

interface PlainBackup {
  format: 'order-tracker-backup'
  encrypted: false
  schemaVersion: number
  exportedAt: string
  tables: Record<string, unknown[]>
}

type StoredPhoto = { blob: Blob } & Record<string, unknown>
type SerialPhoto = { blobBase64: string; blobType: string } & Record<string, unknown>

export async function createBackup(options: { password?: string; includePhotos: boolean }): Promise<Blob> {
  const tables = await repo.exportTables()
  const photos: SerialPhoto[] = []
  if (options.includePhotos) {
    for (const p of tables.photos as StoredPhoto[]) {
      const { blob, ...rest } = p
      photos.push({ ...rest, blobBase64: toBase64(new Uint8Array(await blob.arrayBuffer())), blobType: blob.type })
    }
  }
  tables.photos = photos
  const backup: PlainBackup = {
    format: 'order-tracker-backup',
    encrypted: false,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    tables,
  }
  const json = JSON.stringify(backup)
  const body = options.password ? JSON.stringify(await encryptText(json, options.password)) : json
  return new Blob([body], { type: 'application/json' })
}

export function backupFileName(businessName: string, encrypted: boolean): string {
  const safe = businessName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'orders'
  const date = new Date().toISOString().slice(0, 10)
  return `${safe}-backup-${date}${encrypted ? '-encrypted' : ''}.json`
}

/** Reads a backup file's text. Returns whether it needs a password. */
export function inspectBackup(text: string): { encrypted: boolean } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('This file is not an Order Tracker backup.')
  }
  const p = parsed as { format?: string; encrypted?: boolean }
  if (p?.format !== 'order-tracker-backup') throw new Error('This file is not an Order Tracker backup.')
  return { encrypted: p.encrypted === true }
}

export async function restoreBackup(text: string, password?: string): Promise<void> {
  let parsed = JSON.parse(text) as PlainBackup | EncryptedEnvelope
  if (parsed.encrypted) {
    if (!password) throw new Error('This backup needs its backup password.')
    parsed = JSON.parse(await decryptText(parsed, password)) as PlainBackup
  }
  const backup = parsed as PlainBackup
  if (backup.format !== 'order-tracker-backup' || typeof backup.tables !== 'object') {
    throw new Error('This backup file is damaged.')
  }
  if (backup.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Update the app first.')
  }
  const tables = { ...backup.tables }
  if (!Array.isArray(tables.settings) || tables.settings.length !== 1) {
    throw new Error('This backup has no settings, so it cannot be restored.')
  }
  tables.photos = ((tables.photos ?? []) as SerialPhoto[]).map(({ blobBase64, blobType, ...rest }) => ({
    ...rest,
    blob: new Blob([fromBase64(blobBase64)], { type: blobType || 'image/jpeg' }),
  }))
  await repo.importTables(tables)
}
