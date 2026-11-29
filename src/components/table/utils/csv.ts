import type { Table } from '@tanstack/vue-table'
import { downloadCsvText, escapeCsvCell } from '@/lib/csv'
import { resolvePathValue } from '@/lib/path'
import type { AdminTableFeatures } from '../features'
import type { CsvColumnDef, TableColumnMeta } from '../types'
import { resolveColumnLabel } from './summary'

function stringifyCsvValue(raw: unknown): string | number | boolean | null | undefined {
  if (raw === undefined || raw === null) return ''
  if (Array.isArray(raw)) return raw.join(', ')
  if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
    return raw
  }
  return JSON.stringify(raw)
}

/** 从已编译的表格可见列自动派生 CSV 导出定义（跳过标记 `exportable: false` 的系统列或屏蔽列） */
export function deriveCsvColumnsFromTable<TData extends object>(
  table: Table<AdminTableFeatures, TData>,
): CsvColumnDef<TData>[] {
  const result: CsvColumnDef<TData>[] = []
  for (const col of table.getVisibleLeafColumns()) {
    const meta = col.columnDef.meta as TableColumnMeta<TData> | undefined
    if (meta?.exportable === false) continue
    const accessorFn = meta?.accessor ?? col.accessorFn
    result.push({
      key: col.id,
      header: resolveColumnLabel(col),
      accessor: (row: TData) => {
        if (meta?.exportValue) {
          return meta.exportValue(row)
        }
        const raw = accessorFn ? accessorFn(row, 0) : resolvePathValue(row, col.id)
        return stringifyCsvValue(raw)
      },
    })
  }
  return result
}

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
