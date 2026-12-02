import { maxBy, minBy } from 'es-toolkit/array'
import { mean, sum } from 'es-toolkit/math'
import { resolvePathValue } from '@/lib/path'
import type { SummaryType, TableColumnMeta, TableSummarizerConfig } from '../types'

export type SummaryResult = number | { min: number; max: number } | null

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
