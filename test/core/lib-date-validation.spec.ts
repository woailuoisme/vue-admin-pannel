import { z } from 'zod'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { currentLocale, setAppLocale } from '@/locales'
import {
  compareUtcDateFilter,
  diffMilliseconds,
  formatLocalDateInput,
  formatRelativeTime,
  formatUtcDateTime,
  parseSafeDate,
  startOfUtcDaysAgoIso,
  subUtcDaysIso,
} from '@/lib/date'
import { formatCurrencyCents } from '@/lib/format'
import { createDateRangeSchema, createDateStringSchema, createIntSchema } from '@/lib/validation'
import { m } from '@/paraglide/messages'

describe('Date utilities and date validation schemas', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('formats UTC timestamps for zh-CN, en-US, and custom patterns', () => {
    expect(formatUtcDateTime('2026-01-15T00:30:00Z', 'zh-CN')).toBe('2026/01/15 00:30')
    expect(formatUtcDateTime('2026-01-15T00:30:00Z', 'en-US')).toBe('01/15/2026, 00:30')
    expect(formatUtcDateTime('2026-01-15T00:30:00Z', 'zh-CN', 'yyyy-MM-dd')).toBe('2026-01-15')
    expect(formatUtcDateTime(null, 'zh-CN')).toBe('—')
    expect(formatUtcDateTime('not-a-date', 'zh-CN')).toBe('—')
  })

  it('computes localized relative time strings and UTC day helpers deterministically', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T12:00:00.000Z'))

    expect(formatRelativeTime('2026-06-01T11:00:00.000Z', 'zh-CN')).toContain('1 小时前')
    expect(formatRelativeTime('2026-06-01T11:00:00.000Z', 'en-US')).toContain('1 hour ago')
    expect(formatRelativeTime('invalid', 'zh-CN')).toBeNull()

    expect(startOfUtcDaysAgoIso(0)).toBe('2026-06-01T00:00:00.000Z')
    expect(subUtcDaysIso(7, 10, 15)).toBe('2026-05-25T10:15:00.000Z')
    expect(formatLocalDateInput(new Date(2026, 5, 1, 23, 59))).toBe('2026-06-01')
  })

  it('handles safe date parsing, millisecond diffs, and UTC day-window filter comparisons', () => {
    expect(parseSafeDate('')).toBeNull()
    expect(parseSafeDate('2026-05-20T08:00:00Z')).toBeInstanceOf(Date)
    expect(diffMilliseconds('2026-05-20T08:00:10Z', '2026-05-20T08:00:00Z')).toBe(10_000)
    expect(diffMilliseconds('invalid', '2026-05-20T08:00:00Z')).toBeNull()

    expect(compareUtcDateFilter('2026-05-20T23:59:59.000Z', '2026-05-20', '=')).toEqual({
      validOperand: true,
      matched: true,
    })
    expect(compareUtcDateFilter('2026-05-21T00:00:00.000Z', '2026-05-20', '=')).toEqual({
      validOperand: true,
      matched: false,
    })
    expect(compareUtcDateFilter('2026-05-21T00:00:00.000Z', '2026-05-20', '>')).toEqual({
      validOperand: true,
      matched: true,
    })
    expect(compareUtcDateFilter('2026-05-20T12:00:00.000Z', '2026-05-20', '<=')).toEqual({
      validOperand: true,
      matched: true,
    })
    expect(compareUtcDateFilter('2026-05-20T12:00:00.000Z', 'not-a-date', '=')).toEqual({
      validOperand: false,
      matched: false,
    })
  })

  it('validates date strings and start/end date range ordering with localized errors', () => {
    const dateSchema = createDateStringSchema()
    expect(dateSchema.safeParse('').success).toBe(true)
    expect(dateSchema.safeParse('2026-05-20').success).toBe(true)

    const invalidDate = dateSchema.safeParse('2026-99-99')
    expect(invalidDate.success).toBe(false)
    expect(invalidDate.error?.issues[0]?.message).toBe(m.validation_date_invalid())

    const rangeSchema = createDateRangeSchema()
    expect(rangeSchema.safeParse({ start: '2026-05-01', end: '2026-05-10' }).success).toBe(true)
    expect(rangeSchema.safeParse({ start: '2026-05-01', end: '' }).success).toBe(true)

    const reversedRange = rangeSchema.safeParse({ start: '2026-05-10', end: '2026-05-01' })
    expect(reversedRange.success).toBe(false)
    expect(reversedRange.error?.issues[0]?.path).toEqual(['end'])
    expect(reversedRange.error?.issues[0]?.message).toBe(m.validation_date_range_order())

    const sortSchema = createIntSchema()
    const missingSort = sortSchema.safeParse(undefined)
    expect(missingSort.success).toBe(false)
    expect(missingSort.error?.issues[0]?.message).toBe(m.validation_required())
    expect(missingSort.error?.issues[0]?.message).not.toContain('expected number')

    const floatSort = sortSchema.safeParse(1.5)
    expect(floatSort.success).toBe(false)
    expect(floatSort.error?.issues[0]?.message).toBe(m.validation_int())

    const prevLocale = currentLocale.value
    try {
      const bareEmail = z.email()
      setAppLocale('zh-CN')
      const zhRes = bareEmail.safeParse('bad')
      expect(zhRes.success).toBe(false)
      expect(zhRes.error?.issues[0]?.message).toContain('电子邮件')

      setAppLocale('en-US')
      const enRes = bareEmail.safeParse('bad')
      expect(enRes.success).toBe(false)
      expect(enRes.error?.issues[0]?.message).toContain('email')
    } finally {
      setAppLocale(prevLocale)
    }
  })

  it('keeps UTC day math consistent near UTC midnight and formats integer currency options cleanly', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-01T23:30:00.000Z'))

    expect(subUtcDaysIso(1, 0, 0)).toBe('2026-05-31T00:00:00.000Z')
    expect(startOfUtcDaysAgoIso(1)).toBe('2026-05-31T00:00:00.000Z')
    expect(formatCurrencyCents(25_000_000, 'zh-CN', { maximumFractionDigits: 0 })).not.toContain('.00')
    expect(formatCurrencyCents(25_000_000, 'en-US', { currency: 'USD', maximumFractionDigits: 0 })).toBe('$250,000')
  })
})
