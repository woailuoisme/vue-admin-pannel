export function formatCurrencyCents(cents: number, locale = 'zh-CN', currency = 'CNY'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export function centsToDecimalString(cents: number): string {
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
  return negative ? -cents : cents
}

export function formatUtcDateTime(iso: string | null | undefined, locale = 'zh-CN'): string {
  if (!iso) {
    return '—'
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
