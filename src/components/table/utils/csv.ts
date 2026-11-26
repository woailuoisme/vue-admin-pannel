import { downloadCsvText, escapeCsvCell } from '@/lib/csv'
import type { CsvColumnDef } from '../types'

export function serializeRowsToCsv<TData>(
  columns: readonly CsvColumnDef<TData>[],
  rows: readonly TData[],
): string {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',')
  const bodyLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(col.accessor(row))).join(','),
  )
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`
}

export function exportRowsToCsv<TData>(
  filename: string,
  columns: readonly CsvColumnDef<TData>[],
  rows: readonly TData[],
): void {
  if (typeof document === 'undefined' || columns.length === 0) {
    return
  }
  downloadCsvText(filename, serializeRowsToCsv(columns, rows))
}
