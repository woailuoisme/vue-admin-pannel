import {
  differenceInMilliseconds,
  endOfDay,
  format,
  formatDistanceToNow,
  isAfter,
  isValid,
  parseISO,
  set,
  startOfDay,
  subDays,
} from 'date-fns'
import { enUS, zhCN, type Locale } from 'date-fns/locale'
import { utc } from '@date-fns/utc'

export type DateComparisonOperator = '>' | '>=' | '<' | '<=' | '<>' | '==' | '='

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

export function resolveDateFnsLocale(locale = 'zh-CN'): Locale {
  return locale.toLowerCase().startsWith('en') ? enUS : zhCN
}

export function parseSafeDate(raw: Date | string | number | null | undefined): Date | null {
  if (raw === null || raw === undefined || raw === '') {
    return null
  }
  if (raw instanceof Date) {
    return isValid(raw) ? raw : null
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null
    const d = new Date(raw)
    return isValid(d) ? d : null
  }
  const trimmed = raw.trim()
  if (!trimmed) return null

  const isoParsed = parseISO(trimmed)
  if (isValid(isoParsed)) {
    return isoParsed
  }
  const fallback = new Date(trimmed)
  return isValid(fallback) ? fallback : null
}

/** 将 ISO/日期字符串按 UTC 格式化展示，支持自定义 date-fns format pattern */
export function formatUtcDateTime(iso: string | null | undefined, locale = 'zh-CN', pattern?: string): string {
  const parsed = parseSafeDate(iso)
  if (!parsed) {
    return '—'
  }
  const resolvedPattern = pattern ?? (locale.toLowerCase().startsWith('en') ? 'MM/dd/yyyy, HH:mm' : 'yyyy/MM/dd HH:mm')
  return format(parsed, resolvedPattern, {
    in: utc,
    locale: resolveDateFnsLocale(locale),
  })
}

/** 计算与当前时间的本地化相对描述（如「约 1 小时前」/ "about 1 hour ago"） */
export function formatRelativeTime(iso: string | null | undefined, locale = 'zh-CN'): string | null {
  const parsed = parseSafeDate(iso)
  if (!parsed) {
    return null
  }
  return formatDistanceToNow(parsed, {
    addSuffix: true,
    locale: resolveDateFnsLocale(locale),
  })
}

/** 格式化为本地日历日期字符串（YYYY-MM-DD），与表单日历组件对齐 */
export function formatLocalDateInput(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}

export function subUtcDaysIso(daysAgo: number, hours = 10, minutes = 15): string {
  const target = set(
    subDays(new Date(), daysAgo, { in: utc }),
    { hours, minutes, seconds: 0, milliseconds: 0 },
    { in: utc },
  )
  return target.toISOString()
}

export function startOfUtcDaysAgoIso(daysAgo: number): string {
  return startOfDay(subDays(new Date(), daysAgo, { in: utc }), { in: utc }).toISOString()
}

export function parseUtcDateFilterBounds(raw: string): { start: Date; end: Date } | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (DATE_ONLY_RE.test(trimmed)) {
    const day = parseISO(`${trimmed}T00:00:00.000Z`)
    if (!isValid(day)) return null
    return {
      start: startOfDay(day, { in: utc }),
      end: endOfDay(day, { in: utc }),
    }
  }
  const parsed = parseISO(trimmed)
  if (!isValid(parsed)) return null
  return { start: parsed, end: parsed }
}

export function compareUtcDateFilter(
  leftValue: unknown,
  operand: string,
  op: DateComparisonOperator,
): { validOperand: boolean; matched: boolean } {
  const bounds = parseUtcDateFilterBounds(operand)
  if (!bounds) {
    return { validOperand: false, matched: false }
  }
  const leftDate = parseSafeDate(leftValue as Date | string | number | null | undefined)
  if (!leftDate) {
    return { validOperand: true, matched: op === '<>' }
  }

  const leftTs = leftDate.getTime()
  const startTs = bounds.start.getTime()
  const endTs = bounds.end.getTime()

  switch (op) {
    case '=':
    case '==':
      return { validOperand: true, matched: leftTs >= startTs && leftTs <= endTs }
    case '<>':
      return { validOperand: true, matched: leftTs < startTs || leftTs > endTs }
    case '>':
      return { validOperand: true, matched: leftTs > endTs }
    case '>=':
      return { validOperand: true, matched: leftTs >= startTs }
    case '<':
      return { validOperand: true, matched: leftTs < startTs }
    case '<=':
      return { validOperand: true, matched: leftTs <= endTs }
  }
}

export function isValidDateRangeOrder(start?: string | null, end?: string | null): boolean {
  if (!start || !end) return true
  const startDate = parseSafeDate(start)
  const endDate = parseSafeDate(end)
  if (!startDate || !endDate) return false
  return !isAfter(startDate, endDate)
}

export function diffMilliseconds(later: Date | string | number, earlier: Date | string | number): number | null {
  const right = parseSafeDate(later)
  const left = parseSafeDate(earlier)
  if (!right || !left) return null
  return differenceInMilliseconds(right, left)
}
