import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'
import { Star, TrendingDown, TrendingUp } from '@lucide/vue'
import { Progress } from '@/components/ui/progress'
import { formatCurrencyCents, formatRelativeTime, formatUtcDateTime } from '@/lib/format'
import { i18n } from '@/locales'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import type { SummaryType } from '../types'
import {
  buildFormattedSummarizers,
  createAccessorColumn,
  resolveHeaderText,
  wrapCellContent,
  type CommonColumnOptions,
} from './cell-wrapper'
import CellSparkline from './CellSparkline.vue'

export interface DateTimeColumnOptions<
  TData extends object,
  TValue = string | null,
> extends CommonColumnOptions<TData, TValue> {
  /** Render relative time (e.g. "3 hours ago") while showing exact timestamp in Tooltip */
  since?: boolean
  locale?: string
  format?: (iso: string, row: TData) => string
}

export function dateTimeColumn<TData extends object, TValue = string | null>(
  options: DateTimeColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const iso = raw == null ? '' : String(raw)
    const activeLocale = options.locale ?? i18n.global.locale.value
    const exactFormatted = iso ? formatUtcDateTime(iso, activeLocale) : ''

    let displayText = ''
    if (iso) {
      if (options.format) {
        displayText = options.format(iso, original)
      } else if (options.since) {
        displayText = formatRelativeTime(iso, activeLocale) ?? exactFormatted
      } else {
        displayText = exactFormatted
      }
    }

    const coreNode = h(
      'time',
      {
        ...(iso ? { datetime: iso } : {}),
        class: 'whitespace-nowrap text-muted-foreground tabular-nums',
      },
      displayText,
    )

    return wrapCellContent(
      original,
      raw,
      coreNode,
      { ...options, placeholder: options.placeholder ?? '—' },
      options.since && exactFormatted !== '—' ? exactFormatted : undefined,
    )
  })
}

export interface NumberColumnOptions<
  TData extends object,
  TValue = number,
> extends CommonColumnOptions<TData, TValue> {
  decimals?: number
  locale?: string
  prefix?: string | ((value: number, row: TData) => string)
  suffix?: string | ((value: number, row: TData) => string)
  delta?: boolean
  format?: (value: number, row: TData) => string
  summary?: boolean | readonly SummaryType[]
}

function formatNumericValue(value: number, locale: string, decimals?: number): string {
  const options: Intl.NumberFormatOptions =
    decimals !== undefined
      ? { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
      : { maximumFractionDigits: 2 }
  return new Intl.NumberFormat(locale, options).format(value)
}

export function numberColumn<TData extends object, TValue = number>(
  options: NumberColumnOptions<TData, TValue>,
) {
  const summaryTypes = options.summary === true ? (['sum', 'average'] as const) : options.summary
  const summarizers = buildFormattedSummarizers('number', summaryTypes || undefined, {
    accessorFn: options.accessorFn,
    accessorKey: options.accessorKey ? String(options.accessorKey) : undefined,
    customSummarizers: options.summarizers,
    formatValue: (val) => {
      const activeLocale = options.locale ?? i18n.global.locale.value
      const base = formatNumericValue(val, activeLocale, options.decimals)
      const staticPrefix = typeof options.prefix === 'string' ? options.prefix : ''
      const staticSuffix = typeof options.suffix === 'string' ? options.suffix : ''
      return `${staticPrefix}${base}${staticSuffix}`
    },
  })

  const mergedOptions: NumberColumnOptions<TData, TValue> = {
    ...options,
    align: options.align ?? 'end',
    summarizers,
  }

  return createAccessorColumn<TData, TValue>(mergedOptions, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const num = typeof raw === 'number' ? raw : Number(raw)
    const hasValue = raw !== null && raw !== undefined && Number.isFinite(num)
    const activeLocale = options.locale ?? i18n.global.locale.value

    let formatted = ''
    if (hasValue) {
      if (options.format) {
        formatted = options.format(num, original)
      } else {
        const coreNum = formatNumericValue(num, activeLocale, options.decimals)
        const signPrefix = options.delta && num > 0 ? '+' : ''
        const prefixText =
          typeof options.prefix === 'function'
            ? options.prefix(num, original)
            : (options.prefix ?? '')
        const suffixText =
          typeof options.suffix === 'function'
            ? options.suffix(num, original)
            : (options.suffix ?? '')
        formatted = `${prefixText}${signPrefix}${coreNum}${suffixText}`
      }
    }

    const isPositive = Boolean(options.delta && hasValue && num > 0)
    const isNegative = Boolean(options.delta && hasValue && num < 0)
    const TrendIcon = isPositive ? TrendingUp : isNegative ? TrendingDown : null

    const coreNode = h(
      'span',
      {
        class: cn(
          'inline-flex items-center gap-1 font-medium tabular-nums',
          isPositive && 'text-primary',
          isNegative && 'text-destructive',
        ),
      },
      [TrendIcon ? h(TrendIcon, { class: 'size-3.5 shrink-0' }) : null, formatted],
    )

    return wrapCellContent(original, raw, coreNode, mergedOptions)
  })
}

export interface MoneyColumnOptions<
  TData extends object,
  TValue = number,
> extends CommonColumnOptions<TData, TValue> {
  /** Whether input numeric values represent minor currency units (cents). Defaults to true. */
  cents?: boolean
  currency?: string
  locale?: string
  /** Auto-build formatted footer summarizers (`true` adds `['sum', 'average']`) */
  summary?: boolean | readonly Exclude<SummaryType, 'count'>[]
}

export function moneyColumn<TData extends object, TValue = number>(
  options: MoneyColumnOptions<TData, TValue>,
) {
  const isCents = options.cents ?? true
  const currency = options.currency ?? 'CNY'
  const summaryTypes = options.summary === true ? (['sum', 'average'] as const) : options.summary

  const summarizers = buildFormattedSummarizers('money', summaryTypes || undefined, {
    accessorFn: options.accessorFn,
    accessorKey: options.accessorKey ? String(options.accessorKey) : undefined,
    customSummarizers: options.summarizers,
    formatValue: (val) => {
      const activeLocale = options.locale ?? i18n.global.locale.value
      const minorCents = isCents ? Math.round(val) : Math.round(val * 100)
      return formatCurrencyCents(minorCents, activeLocale, currency)
    },
  })

  const mergedOptions: MoneyColumnOptions<TData, TValue> = {
    ...options,
    align: options.align ?? 'end',
    summarizers,
  }

  return createAccessorColumn<TData, TValue>(mergedOptions, ({ getValue, row }) => {
    const raw = getValue()
    const num = typeof raw === 'number' ? raw : Number(raw)
    const activeLocale = options.locale ?? i18n.global.locale.value
    const hasValue = raw !== null && raw !== undefined && Number.isFinite(num)
    const centsVal = isCents ? num : Math.round(num * 100)
    const formatted = hasValue ? formatCurrencyCents(centsVal, activeLocale, currency) : ''

    const coreNode = h('span', { class: 'font-medium tabular-nums' }, formatted)
    return wrapCellContent(row.original, raw, coreNode, mergedOptions)
  })
}

export interface ProgressColumnOptions<
  TData extends object,
  TValue = number,
> extends CommonColumnOptions<TData, TValue> {
  max?: number | ((row: TData) => number)
  lowThreshold?: number
  showPercent?: boolean
  formatLabel?: (value: number, max: number, row: TData) => string
}

export function progressColumn<TData extends object, TValue = number>(
  options: ProgressColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const val = typeof raw === 'number' ? raw : Number(raw ?? 0)
    const resolvedMax =
      typeof options.max === 'function' ? options.max(original) : (options.max ?? 100)
    const safeMax = resolvedMax > 0 ? resolvedMax : 100
    const pct = Math.max(0, Math.min(100, Math.round((val / safeMax) * 100)))
    const isLow = typeof options.lowThreshold === 'number' && val <= options.lowThreshold

    const labelText = options.formatLabel
      ? options.formatLabel(val, safeMax, original)
      : options.showPercent
        ? `${pct}%`
        : `${val} / ${safeMax}`

    const coreNode = h('div', { class: 'flex min-w-28 items-center gap-2' }, [
      h(Progress, { modelValue: pct, class: 'h-1.5 w-16 shrink-0' }),
      h(
        'span',
        {
          class: cn(
            'text-xs whitespace-nowrap tabular-nums',
            isLow ? 'font-medium text-destructive' : 'text-muted-foreground',
          ),
        },
        labelText,
      ),
    ])

    return wrapCellContent(original, raw, coreNode, options)
  })
}

export interface RatingColumnOptions<
  TData extends object,
  TValue = number,
> extends CommonColumnOptions<TData, TValue> {
  max?: number
  showValue?: boolean
  reviewCount?: (row: TData) => number | null | undefined
}

export function ratingColumn<TData extends object, TValue = number>(
  options: RatingColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const maxStars = Math.max(1, options.max ?? 5)
    const num = typeof raw === 'number' ? raw : Number(raw)
    const hasValue = raw !== null && raw !== undefined && Number.isFinite(num)
    const clamped = hasValue ? Math.max(0, Math.min(maxStars, num)) : 0
    const filledCount = Math.round(clamped)
    const count = options.reviewCount?.(original)

    const stars = Array.from({ length: maxStars }, (_, idx) =>
      h(Star, {
        class: cn(
          'size-3.5 shrink-0',
          idx < filledCount ? 'fill-primary text-primary' : 'text-muted-foreground/30',
        ),
        'aria-hidden': 'true',
      }),
    )

    const coreNode = hasValue
      ? h('span', { class: 'inline-flex items-center gap-1.5' }, [
          h('span', { class: 'inline-flex items-center gap-0.5' }, stars),
          options.showValue !== false
            ? h('span', { class: 'text-xs font-medium tabular-nums' }, clamped.toFixed(1))
            : null,
          typeof count === 'number'
            ? h('span', { class: 'text-xs text-muted-foreground tabular-nums' }, `(${count})`)
            : null,
        ])
      : null

    return wrapCellContent(original, raw, coreNode, options)
  })
}

export interface SparklineColumnOptions<
  TData extends object,
  TValue = readonly number[],
> extends CommonColumnOptions<TData, TValue> {
  showLatest?: boolean
  showDelta?: boolean
  formatValue?: (value: number, row: TData) => string
  tone?: 'auto' | 'primary' | 'destructive' | 'neutral'
}

export function sparklineColumn<TData extends object, TValue = readonly number[]>(
  options: SparklineColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const values = Array.isArray(raw) ? raw.map((item) => Number(item)) : []
    const latest = values.at(-1)
    const formattedLatest =
      latest !== undefined && Number.isFinite(latest) && options.formatValue
        ? options.formatValue(latest, original)
        : undefined

    const coreNode = h(CellSparkline, {
      values,
      showLatest: options.showLatest ?? true,
      showDelta: options.showDelta ?? true,
      formattedLatest,
      tone: options.tone ?? 'auto',
    })

    return wrapCellContent(original, raw, coreNode, options)
  })
}

export interface IndexColumnOptions {
  header?: string | (() => string)
  align?: 'start' | 'center' | 'end'
  size?: number
}

export function indexColumn<TData extends object>(
  options: IndexColumnOptions = {},
  // eslint-disable-next-line typescript/no-explicit-any
): ColumnDef<AdminTableFeatures, TData, any> {
  const helper = createColumnHelper<AdminTableFeatures, TData>()
  return helper.display({
    id: '__index__',
    header: () =>
      options.header ? resolveHeaderText(options.header) : i18n.global.t('table.indexColumn'),
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: options.size ?? 56,
    meta: {
      align: options.align ?? 'center',
      exportable: false,
    },
    cell: ({ row, table }) => {
      const { pageIndex, pageSize } = table.atoms.pagination?.get() ?? {
        pageIndex: 0,
        pageSize: 10,
      }
      const seq = pageIndex * pageSize + row.index + 1
      return h('span', { class: 'text-xs text-muted-foreground tabular-nums' }, String(seq))
    },
  })
}
