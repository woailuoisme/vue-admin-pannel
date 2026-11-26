const currencyFormatters = new Map<string, Intl.NumberFormat>()
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>()
const relativeFormatters = new Map<string, Intl.RelativeTimeFormat>()

export function formatCurrencyCents(cents: number, locale = 'zh-CN', currency = 'CNY'): string {
  const key = `${locale}:${currency}`
  let formatter = currencyFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    currencyFormatters.set(key, formatter)
  }
  return formatter.format(cents / 100)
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

export function formatUtcDateTime(iso: string | null | undefined, locale = 'zh-CN'): string {
  if (!iso) {
    return '—'
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  let formatter = dateTimeFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    })
    dateTimeFormatters.set(locale, formatter)
  }
  return formatter.format(date)
}

export function formatRelativeTime(
  iso: string | null | undefined,
  locale = 'zh-CN',
): string | null {
  if (!iso) return null
  const target = new Date(iso)
  if (Number.isNaN(target.getTime())) return null

  const diffSec = Math.round((target.getTime() - Date.now()) / 1000)
  const absSec = Math.abs(diffSec)
  let rtf = relativeFormatters.get(locale)
  if (!rtf) {
    rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    relativeFormatters.set(locale, rtf)
  }

  if (absSec < 60) return rtf.format(diffSec, 'second')
  if (absSec < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (absSec < 86_400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (absSec < 2_592_000) return rtf.format(Math.round(diffSec / 86_400), 'day')
  if (absSec < 31_536_000) return rtf.format(Math.round(diffSec / 2_592_000), 'month')
  return rtf.format(Math.round(diffSec / 31_536_000), 'year')
}
