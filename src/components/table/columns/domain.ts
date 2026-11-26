import { h } from 'vue'
import { createColumnHelper, type ColumnDef } from '@tanstack/vue-table'
import { Progress } from '@/components/ui/progress'
import { formatCurrencyCents, formatRelativeTime, formatUtcDateTime } from '@/lib/format'
import { i18n } from '@/locales'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import type { SummaryType, TableSummarizerConfig } from '../types'
import {
  createAccessorColumn,
  resolveHeaderText,
  wrapCellContent,
  type CommonColumnOptions,
} from './cell-wrapper'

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
      { placeholder: options.placeholder ?? '—', ...options },
      options.since && exactFormatted !== '—' ? exactFormatted : undefined,
    )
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

function buildMoneySummarizers<TData extends object, TValue>(
  options: MoneyColumnOptions<TData, TValue>,
  isCents: boolean,
  currency: string,
): readonly TableSummarizerConfig<TData>[] | undefined {
  if (options.summarizers) return options.summarizers
  if (!options.summary) return undefined

  const types: readonly Exclude<SummaryType, 'count'>[] =
    options.summary === true ? ['sum', 'average'] : options.summary

  const formatNum = (val: number) => {
    const activeLocale = options.locale ?? i18n.global.locale.value
    const minorCents = isCents ? Math.round(val) : Math.round(val * 100)
    return formatCurrencyCents(minorCents, activeLocale, currency)
  }

  return types.map((type) => ({
    id: `money-${type}`,
    type,
    accessor: options.accessorFn
      ? (row: TData) => Number(options.accessorFn!(row))
      : options.accessorKey
        ? (row: TData) => Number((row as Record<string, unknown>)[options.accessorKey!])
        : undefined,
    formatter: (v) => {
      if (v === null) return '—'
      if (typeof v === 'number') return formatNum(v)
      return `${formatNum(v.min)} ~ ${formatNum(v.max)}`
    },
  }))
}

export function moneyColumn<TData extends object, TValue = number>(
  options: MoneyColumnOptions<TData, TValue>,
) {
  const isCents = options.cents ?? true
  const currency = options.currency ?? 'CNY'
  const mergedOptions: MoneyColumnOptions<TData, TValue> = {
    align: options.align ?? 'end',
    ...options,
    summarizers: buildMoneySummarizers(options, isCents, currency),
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
