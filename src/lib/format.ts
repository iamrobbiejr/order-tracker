// Small display helpers shared by screens.

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
}

export function backupDue(lastBackupAt: string | undefined, intervalDays: number): boolean {
  if (!lastBackupAt) return true
  return Date.now() - new Date(lastBackupAt).getTime() > intervalDays * 86_400_000
}
