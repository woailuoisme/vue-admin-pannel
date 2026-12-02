import { memoize } from 'es-toolkit/function'

/** memoize 仅支持单参数，缓存键统一用 `locale:currency:minDigits:maxDigits` */
const currencyFormatters = memoize((cacheKey: string) => {
  const [locale, currency, minStr, maxStr] = cacheKey.split(':')
  const minimumFractionDigits = Number(minStr)
  const maximumFractionDigits = Number(maxStr)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isFinite(minimumFractionDigits) ? minimumFractionDigits : 2,
    maximumFractionDigits: Number.isFinite(maximumFractionDigits) ? maximumFractionDigits : 2,
  })
})

export interface FormatCurrencyOptions {
  currency?: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
}

const numberFormatters = memoize((cacheKey: string) => {
  const [locale, rawDecimals] = cacheKey.split(':')
  const decimals = rawDecimals === '' ? undefined : Number(rawDecimals)
  const options: Intl.NumberFormatOptions =
    decimals !== undefined && Number.isFinite(decimals)
      ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
      : { maximumFractionDigits: 2 }
  return new Intl.NumberFormat(locale, options)
})

export function formatNumber(value: number, locale = 'zh-CN', decimals?: number): string {
  const decKey = decimals !== undefined ? String(decimals) : ''
  return numberFormatters(`${locale}:${decKey}`).format(value)
}

export function formatCurrencyCents(
  cents: number,
  locale = 'zh-CN',
  currencyOrOptions: string | FormatCurrencyOptions = 'CNY',
): string {
  const opts = typeof currencyOrOptions === 'string' ? { currency: currencyOrOptions } : currencyOrOptions
  const currency = opts.currency ?? 'CNY'
  const maxDigits = opts.maximumFractionDigits ?? 2
  const minDigits = opts.minimumFractionDigits ?? Math.min(2, maxDigits)
  return currencyFormatters(`${locale}:${currency}:${minDigits}:${maxDigits}`).format(cents / 100)
}

export function centsToDecimalString(cents: number): string {
  if (!Number.isFinite(cents)) return '0.00'
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(Math.trunc(cents))
  const whole = Math.floor(abs / 100)
  const frac = String(abs % 100).padStart(2, '0')
  return `${sign}${whole}.${frac}`
}

export function decimalStringToCents(raw: string | number): number {
  const normalized = String(raw).trim()
  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
    return Number.NaN
  }
  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [wholePart = '0', fracPart = ''] = unsigned.split('.')
  const cents = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'))
  return negative && cents !== 0 ? -cents : cents
}

export { formatRelativeTime, formatUtcDateTime } from './date'
