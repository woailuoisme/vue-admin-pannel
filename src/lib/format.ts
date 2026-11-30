import { memoize } from 'es-toolkit/function'

/** memoize 仅支持单参数，缓存键统一用 `locale:currency` */
const currencyFormatters = memoize((cacheKey: string) => {
  const [locale, currency] = cacheKey.split(':')
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
})

const dateTimeFormatters = memoize(
  (locale: string) =>
    new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }),
)

const relativeFormatters = memoize(
  (locale: string) => new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }),
)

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

export function formatCurrencyCents(cents: number, locale = 'zh-CN', currency = 'CNY'): string {
  return currencyFormatters(`${locale}:${currency}`).format(cents / 100)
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
  return dateTimeFormatters(locale).format(date)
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
  const rtf = relativeFormatters(locale)

  if (absSec < 60) return rtf.format(diffSec, 'second')
  if (absSec < 3600) return rtf.format(Math.round(diffSec / 60), 'minute')
  if (absSec < 86_400) return rtf.format(Math.round(diffSec / 3600), 'hour')
  if (absSec < 2_592_000) return rtf.format(Math.round(diffSec / 86_400), 'day')
  if (absSec < 31_536_000) return rtf.format(Math.round(diffSec / 2_592_000), 'month')
  return rtf.format(Math.round(diffSec / 31_536_000), 'year')
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Escape untrusted text before interpolating into HTML tooltip strings */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch)
}
