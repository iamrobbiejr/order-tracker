// The single entry point the UI uses for data. To use another backend, export a different
// Repository implementation here and replace useLive with your own data hook.
import { useLiveQuery } from 'dexie-react-hooks'
import { DEMO_DB, REAL_DB, isDemoMode } from './db'
import { DexieRepository } from './dexieRepository'
import type { Repository } from './repository'

export const demoMode = isDemoMode()
const dexieRepo = new DexieRepository(demoMode ? DEMO_DB : REAL_DB)
export const repo: Repository = dexieRepo

/** Re-runs the query whenever the underlying data changes. Returns undefined while loading. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined {
  return useLiveQuery(query, deps)
}

export type { Repository, Snapshot, Draft } from './repository'
export { setDemoMode } from './db'
