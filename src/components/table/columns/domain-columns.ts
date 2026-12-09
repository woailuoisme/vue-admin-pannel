import {
  presentDateTimeValue,
  presentMoneyValue,
  presentNumberValue,
  presentProgressValue,
  presentRatingValue,
  presentSparklineValue,
} from '@/components/display'
import { formatCurrencyCents, formatNumber } from '@/lib/format'
import { currentLocale } from '@/locales'
import type { SummaryType, TableColumnDef } from '../types'
import { buildFormattedSummarizers, renderCellShell, resolveRowOption, resolveSummaryTypes } from './cell-render'
import { toSummaryNumber } from '../utils/summary'
import { createColumnDef, type BaseColumnOptions } from './column-factory'

export interface DateTimeColumnOptions<TData extends object, TValue = string | null> extends BaseColumnOptions<
  TData,
  TValue
> {
  since?: boolean
  locale?: string
  pattern?: string
  format?: (iso: string, row: TData) => string
}

export function dateTimeColumn<TData extends object = Record<string, unknown>, TValue = string | null>(
  keyOrId: string,
  options: DateTimeColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    defaultPlaceholder: '—',
    renderCell: ({ row, value, shellOptions }) => {
      const iso = value == null ? '' : String(value)
      const presented = presentDateTimeValue(value, {
        since: options.since,
        locale: options.locale,
        pattern: options.pattern,
        customText: iso && options.format ? options.format(iso, row) : undefined,
      })
      return renderCellShell(row, value, presented.node, shellOptions, presented.autoTooltip, presented.isEmpty)
    },
  })
}

export interface NumberColumnOptions<TData extends object, TValue = number> extends BaseColumnOptions<TData, TValue> {
  decimals?: number
  locale?: string
  delta?: boolean
  format?: (value: number, row: TData) => string
  summary?: boolean | readonly SummaryType[]
}

export function numberColumn<TData extends object = Record<string, unknown>, TValue = number>(
  keyOrId: string,
  options: NumberColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    defaultAlign: 'end',
    resolveSummarizers: (fieldKey, baseOpts) =>
      buildFormattedSummarizers('number', resolveSummaryTypes(options.summary), {
        accessorFn: baseOpts.accessor,
        accessorKey: fieldKey,
        customSummarizers: baseOpts.summarizers,
        formatValue: (val) => {
          const activeLocale = options.locale ?? currentLocale.value
          const base = formatNumber(val, activeLocale, options.decimals)
          const staticPrefix = typeof baseOpts.prefix === 'string' ? baseOpts.prefix : ''
          const staticSuffix = typeof baseOpts.suffix === 'string' ? baseOpts.suffix : ''
          return `${staticPrefix}${base}${staticSuffix}`
        },
      }),
    renderCell: ({ row, value, shellOptions }) => {
      const num = toSummaryNumber(value)
      const presented = presentNumberValue(value, {
        decimals: options.decimals,
        locale: options.locale,
        delta: options.delta,
        customText: num !== null && options.format ? options.format(num, row) : undefined,
        prefix: resolveRowOption(options.prefix, value, row) ?? '',
        suffix: resolveRowOption(options.suffix, value, row) ?? '',
      })

      const effectiveShell = presented.suppressAffix
        ? { ...shellOptions, prefix: undefined, suffix: undefined }
        : shellOptions

      return renderCellShell(row, value, presented.node, effectiveShell, undefined, presented.isEmpty)
    },
  })
}

export interface MoneyColumnOptions<TData extends object, TValue = number> extends BaseColumnOptions<TData, TValue> {
  cents?: boolean
  currency?: string
  locale?: string
  summary?: boolean | readonly Exclude<SummaryType, 'count'>[]
}

export function moneyColumn<TData extends object = Record<string, unknown>, TValue = number>(
  keyOrId: string,
  options: MoneyColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  const isCents = options.cents ?? true
  const currencyCode = options.currency ?? 'CNY'

  return createColumnDef(keyOrId, options, {
    defaultAlign: 'end',
    resolveSummarizers: (fieldKey, baseOpts) =>
      buildFormattedSummarizers('money', resolveSummaryTypes(options.summary), {
        accessorFn: baseOpts.accessor,
        accessorKey: fieldKey,
        customSummarizers: baseOpts.summarizers,
        formatValue: (val) => {
          const activeLocale = options.locale ?? currentLocale.value
          const minorCents = isCents ? Math.round(val) : Math.round(val * 100)
          return formatCurrencyCents(minorCents, activeLocale, currencyCode)
        },
      }),
    renderCell: ({ row, value, shellOptions }) => {
      const presented = presentMoneyValue(value, {
        cents: isCents,
        currency: currencyCode,
        locale: options.locale,
      })
      return renderCellShell(row, value, presented.node, shellOptions, undefined, presented.isEmpty)
    },
  })
}

export interface ProgressColumnOptions<TData extends object, TValue = number> extends BaseColumnOptions<TData, TValue> {
  max?: number | ((row: TData) => number)
  lowThreshold?: number
  showPercent?: boolean
  formatLabel?: (value: number, max: number, row: TData) => string
}

export function progressColumn<TData extends object = Record<string, unknown>, TValue = number>(
  keyOrId: string,
  options: ProgressColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const num = toSummaryNumber(value)
      const resolvedMax = typeof options.max === 'function' ? options.max(row) : (options.max ?? 100)
      const safeMax = resolvedMax > 0 ? resolvedMax : 100
      const presented = presentProgressValue(value, {
        max: safeMax,
        lowThreshold: options.lowThreshold,
        showPercent: options.showPercent,
        customLabel: num !== null ? options.formatLabel?.(num, safeMax, row) : undefined,
        compact: true,
      })
      return renderCellShell(row, value, presented.node, shellOptions, undefined, presented.isEmpty)
    },
  })
}

export interface RatingColumnOptions<TData extends object, TValue = number> extends BaseColumnOptions<TData, TValue> {
  max?: number
  showValue?: boolean
  reviewCount?: (row: TData) => number | null | undefined
}

export function ratingColumn<TData extends object = Record<string, unknown>, TValue = number>(
  keyOrId: string,
  options: RatingColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const presented = presentRatingValue(value, {
        max: Math.max(1, options.max ?? 5),
        showValue: options.showValue ?? true,
        reviewCount: options.reviewCount?.(row),
      })
      return renderCellShell(row, value, presented.node, shellOptions, undefined, presented.isEmpty)
    },
  })
}

export interface SparklineColumnOptions<TData extends object, TValue = readonly number[]> extends BaseColumnOptions<
  TData,
  TValue
> {
  showLatest?: boolean
  showDelta?: boolean
  formatValue?: (value: number, row: TData) => string
  tone?: 'auto' | 'primary' | 'destructive' | 'neutral'
}

export function sparklineColumn<TData extends object = Record<string, unknown>, TValue = readonly number[]>(
  keyOrId: string,
  options: SparklineColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const values = Array.isArray(value) ? value.map(toSummaryNumber).filter((n): n is number => n !== null) : []
      const latest = values.at(-1)
      const formattedLatest = latest !== undefined && options.formatValue ? options.formatValue(latest, row) : undefined

      const presented = presentSparklineValue(value, {
        showLatest: options.showLatest ?? true,
        showDelta: options.showDelta ?? true,
        formattedLatest,
        tone: options.tone ?? 'auto',
      })
      return renderCellShell(row, value, presented.node, shellOptions, undefined, presented.isEmpty)
    },
  })
}
