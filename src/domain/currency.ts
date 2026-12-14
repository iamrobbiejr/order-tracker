// Currency list and defaults. ZWL is deliberately absent: Zimbabwe uses ZWG (ZiG) since April 2024.

export const DEFAULT_FAVOURITES = ['USD', 'ZAR', 'ZWG']

const COMMON = [
  'USD', 'ZAR', 'ZWG', 'BWP', 'ZMW', 'NAD', 'MZN', 'MWK', 'LSL', 'SZL', 'KES', 'NGN', 'GHS', 'TZS', 'UGX',
  'EUR', 'GBP', 'CNY', 'AED', 'INR', 'AUD', 'CAD',
]

/** All ISO 4217 codes the browser knows, plus ZWG for older phones, minus the retired ZWL. */
export function allCurrencies(): string[] {
  let codes: string[] = []
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
    codes = intl.supportedValuesOf?.('currency') ?? []
  } catch {
    codes = []
  }
  const set = new Set([...COMMON, ...codes])
  set.delete('ZWL')
  return [...set].sort()
}

export function isCurrencyCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code) && code !== 'ZWL'
}

const REGION_CURRENCY: Record<string, string> = {
  ZA: 'ZAR', ZW: 'USD', BW: 'BWP', ZM: 'ZMW', NA: 'NAD', MZ: 'MZN', MW: 'MWK', LS: 'LSL', SZ: 'SZL',
  KE: 'KES', NG: 'NGN', GH: 'GHS', TZ: 'TZS', UG: 'UGX', US: 'USD', GB: 'GBP', AU: 'AUD', CA: 'CAD',
  IN: 'INR', AE: 'AED', CN: 'CNY', DE: 'EUR', FR: 'EUR', IE: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR',
  PT: 'EUR', BE: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
}

/** Best guess of the phone's currency from its language region, e.g. en-ZA -> ZAR. */
export function currencyFromLocale(locale: string | undefined): string {
  if (!locale) return 'USD'
  try {
    const region = new Intl.Locale(locale).maximize().region
    return (region && REGION_CURRENCY[region]) || 'USD'
  } catch {
    return 'USD'
  }
}
