import type { SummaryType, TableSummarizerConfig } from '../types'

export type SummaryResult = number | { min: number; max: number } | null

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
    return values.reduce((acc, v) => acc + v, 0)
  }

  if (type === 'average') {
    const total = values.reduce((acc, v) => acc + v, 0)
    return total / values.length
  }

  let min = values[0]!
  let max = values[0]!
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
  }
  return { min, max }
}

export function resolveColumnLabel(col: {
  id: string
  columnDef: { header?: unknown; meta?: unknown }
}): string {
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
