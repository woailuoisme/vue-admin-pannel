import type { Table } from '@tanstack/vue-table'
import type { AdminTableFeatures } from '../features'
import type { TableColumnMeta } from '../types'
import { resolveColumnLabel } from '../utils/summary'
import type { TableExportColumnItem } from './types'

/**
 * 从已编译的表格叶子列导出配置清单（保留可见性初值，跳过系统辅助列及标记 `exportable: false` 的列）。
 */
export function deriveServerExportColumns<TData extends object>(
  table: Table<AdminTableFeatures, TData>,
): TableExportColumnItem[] {
  const result: TableExportColumnItem[] = []
  for (const col of table.getAllLeafColumns()) {
    const meta = col.columnDef.meta as TableColumnMeta<TData> | undefined
    if (meta?.exportable === false) continue
    result.push({
      key: col.id,
      label: resolveColumnLabel(col),
      visible: col.getIsVisible(),
    })
  }
  return result
}
