import { repo, useLive, type Snapshot } from '../data'

/** Live view of all records. Small datasets (one shopper) make this simple and fast enough. */
export function useSnapshot(): Snapshot | undefined {
  return useLive(() => repo.snapshot())
}
