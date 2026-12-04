import { maxBy, minBy } from 'es-toolkit/array'
import { mean, sum } from 'es-toolkit/math'
import { resolvePathValue } from '@/lib/path'
import type { SummaryType, TableColumnMeta, TableSummarizerConfig } from '../types'

export type SummaryResult = number | { min: number; max: number } | null

export interface SummaryColumnLike<TData extends object = Record<string, unknown>> {
  id: string
  accessorFn?: (row: TData, index: number) => unknown
  columnDef: { header?: unknown; meta?: unknown }
}

export interface ColumnSummaryEntry {
  key: string
  columnLabel: string
  summarizerLabel?: string
  type: SummaryType
  value: string
}

/**
 * 将单元格原始值安全转换为可参与汇总计算的有限数值；空值返回 null，避免误强转为 0。
 */
export function toSummaryNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (trimmed === '') return null
    const num = Number(trimmed)
    return Number.isFinite(num) ? num : null
  }
  return null
}

export function resolveColumnRawValue<TData extends object>(
  col: { id: string; accessorFn?: (row: TData, index: number) => unknown; columnDef: { meta?: unknown } },
  row: TData,
): unknown {
  const meta = col.columnDef.meta as TableColumnMeta<TData> | undefined
  const accessor = meta?.accessor ?? col.accessorFn
  return accessor ? accessor(row, 0) : resolvePathValue(row, col.id)
}

export function computeSummaryValue<TData extends object>(
  rows: readonly TData[],
  type: SummaryType,
  accessor: (row: TData) => number | null | undefined,
): SummaryResult {
  if (type === 'count') {
    return rows.length
  }

  const values: number[] = []
  for (const row of rows) {
    const val = accessor(row)
    if (typeof val === 'number' && Number.isFinite(val)) {
      values.push(val)
    }
  }

  if (values.length === 0) {
    return null
  }

  if (type === 'sum') {
    return sum(values)
  }

  if (type === 'average') {
    return mean(values)
  }

  return { min: minBy(values, (v) => v)!, max: maxBy(values, (v) => v)! }
}

export function resolveColumnLabel(col: { id: string; columnDef: { header?: unknown; meta?: unknown } }): string {
  const metaLabel = (col.columnDef.meta as { label?: string } | undefined)?.label
  if (metaLabel) return metaLabel
  const header = col.columnDef.header
  if (typeof header === 'function') {
    const resolved = (header as () => unknown)()
    if (typeof resolved === 'string' && resolved.length > 0) return resolved
  }
  if (typeof header === 'string' && header.length > 0) return header
  return col.id
}

export function formatSummaryValue<TData extends object>(
  rows: readonly TData[],
  summarizer: TableSummarizerConfig<TData>,
  fallbackAccessor: (row: TData) => number | null | undefined,
): string {
  const accessor = summarizer.accessor ?? fallbackAccessor
  const raw = computeSummaryValue(rows, summarizer.type, accessor)
  if (summarizer.formatter) {
    return summarizer.formatter(raw)
  }
  if (raw === null) {
    return '—'
  }
  if (typeof raw === 'number') {
    return Number.isInteger(raw) ? raw.toLocaleString() : raw.toFixed(2)
  }
  return `${raw.min.toLocaleString()} ~ ${raw.max.toLocaleString()}`
}

export function collectColumnSummaries<TData extends object>(
  rows: readonly TData[],
  columns: readonly SummaryColumnLike<TData>[],
  options?: { onlyFirst?: boolean },
): ColumnSummaryEntry[] {
  if (rows.length === 0) return []
  const entries: ColumnSummaryEntry[] = []
  for (const col of columns) {
    const meta = col.columnDef.meta as TableColumnMeta<TData> | undefined
    const summarizers = meta?.summarizers
    if (!summarizers?.length) continue
    const columnLabel = resolveColumnLabel(col)
    const activeSummarizers = options?.onlyFirst ? [summarizers[0]!] : summarizers
    const fallbackAccessor = (row: TData) => toSummaryNumber(resolveColumnRawValue(col, row))
    for (const item of activeSummarizers) {
      entries.push({
        key: `${col.id}-${item.id}`,
        columnLabel,
        summarizerLabel: item.label,
        type: item.type,
        value: formatSummaryValue(rows, item, fallbackAccessor),
      })
    }
  }
  return entries
}
