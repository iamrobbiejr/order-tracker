// Integer money maths. Every amount is a whole number of minor units (cents).
// Never pass a float amount in or out of these functions.

/** Round a / b half up (away from zero for negatives), for integers a and b > 0. */
export function divRoundHalfUp(a: number, b: number): number {
  if (b <= 0) throw new Error('divisor must be positive')
  const sign = a < 0 ? -1 : 1
  const abs = Math.abs(a)
  return sign * Math.floor((abs * 2 + b) / (2 * b))
}

/** Round an integer amount half up to a step (e.g. 100 = nearest whole unit). */
export function roundToStep(amount: number, step: number): number {
  return divRoundHalfUp(amount, step) * step
}

/**
 * A percentage (in basis points) of an amount, rounded half up to the step.
 * Uses integer maths only: amount * bps is exact for any realistic amount.
 */
export function percentOfRounded(amount: number, bps: number, step: number): number {
  return divRoundHalfUp(amount * bps, 10000 * step) * step
}

/** Convert an amount with a typed rate, rounded half up to the cent. */
export function convert(amount: number, rate: number): number {
  if (!Number.isFinite(rate) || rate <= 0) throw new Error('rate must be a positive number')
  // Work in rate scaled to 1e6 so rates with up to 6 decimals are exact.
  const scaledRate = Math.round(rate * 1_000_000)
  return divRoundHalfUp(amount * scaledRate, 1_000_000)
}

/** Parse a typed amount like "1 234,50" or "1234.5" into minor units. Returns null if invalid. */
export function parseMoney(input: string): number | null {
  let s = input.trim().replace(/[\s ']/g, '')
  if (s === '') return null
  const negative = s.startsWith('-')
  if (negative) s = s.slice(1)
  // Accept a comma as the decimal separator when there is no dot.
  if (s.includes(',') && !s.includes('.')) {
    const parts = s.split(',')
    s = parts.length === 2 && parts[1].length <= 2 ? parts.join('.') : parts.join('')
  } else {
    s = s.replace(/,/g, '')
  }
  if (!/^\d+(\.\d{0,2})?$/.test(s) && !/^\.\d{1,2}$/.test(s)) return null
  const [whole, frac = ''] = s.split('.')
  const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2))
  return negative ? -cents : cents
}

/** Parse a percentage like "10" or "7.5" into basis points. */
export function parsePercent(input: string): number | null {
  const s = input.trim().replace('%', '').replace(',', '.')
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null
  const [whole, frac = ''] = s.split('.')
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2))
}

/** Parse an exchange rate (positive, up to 6 decimals). */
export function parseRate(input: string): number | null {
  const s = input.trim().replace(',', '.')
  if (!/^\d+(\.\d{0,6})?$/.test(s)) return null
  const n = Number(s)
  return n > 0 ? n : null
}

/** Minor units to an input-friendly string: 123450 -> "1234.50". */
export function toInputString(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

export function bpsToInput(bps: number): string {
  return bps % 100 === 0 ? String(bps / 100) : (bps / 100).toFixed(2)
}

const numberFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Format minor units for display with the ISO code, e.g. formatMoney(123450, "ZAR") -> "ZAR 1,234.50".
 * The code is always shown because users mix USD, ZAR and ZWG and "$" would be ambiguous.
 */
export function formatMoney(amount: number, currency: string): string {
  const sign = amount < 0 ? '-' : ''
  return `${sign}${currency} ${numberFormat.format(Math.abs(amount) / 100)}`
}
