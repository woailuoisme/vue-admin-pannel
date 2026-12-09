import { h, type VNodeChild } from 'vue'
import type { CellContext } from '@tanstack/vue-table'
import { Minus } from '@lucide/vue'
import type { ActionDef } from '@/components/action'
import { Checkbox } from '@/components/ui/checkbox'
import { resolveLabel } from '@/lib/reactive'
import { createAppColumnHelper, type AdminTableFeatures } from '../features'
import type { TableColumnDef } from '../types'
import { renderCellShell, type TextOrFn } from './cell-render'
import CellActions from './CellActions.vue'
import { createColumnDef, type BaseColumnOptions } from './column-factory'
import { m } from '@/paraglide/messages'

export interface SelectionColumnOptions {
  selectAllLabel?: () => string
  selectRowLabel?: () => string
  size?: number
}

export function selectionColumn<TData extends object = Record<string, unknown>>(
  options: SelectionColumnOptions = {},
): TableColumnDef<TData> {
  const helper = createAppColumnHelper<TData>()
  const width = options.size ?? 40
  const allLabel = options.selectAllLabel ?? (() => m.table_select_all())
  const rowLabel = options.selectRowLabel ?? (() => m.table_select_row())

  return helper.display({
    id: 'select',
    enableHiding: false,
    enableSorting: false,
    enableResizing: false,
    size: width,
    minSize: width,
    maxSize: width,
    meta: {
      exportable: false,
    },
    header: ({ table }) => {
      const allSelected = table.getIsAllPageRowsSelected()
      const someSelected = table.getIsSomePageRowsSelected()
      const modelValue: boolean | 'indeterminate' = allSelected ? true : someSelected ? 'indeterminate' : false

      return h(
        Checkbox,
        {
          modelValue,
          'aria-label': allLabel(),
          'onUpdate:modelValue': (val: boolean | 'indeterminate') => {
            table.toggleAllPageRowsSelected(Boolean(val))
          },
        },
        modelValue === 'indeterminate' ? () => h(Minus) : undefined,
      )
    },
    cell: ({ row }) =>
      h(
        'div',
        {
          class: 'inline-flex items-center',
          onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        h(Checkbox, {
          modelValue: row.getIsSelected(),
          disabled: !row.getCanSelect(),
          'aria-label': rowLabel(),
          'onUpdate:modelValue': (val: boolean | 'indeterminate') => {
            row.toggleSelected(Boolean(val))
          },
        }),
      ),
  })
}

export interface IndexColumnOptions {
  label?: TextOrFn
  align?: 'start' | 'center' | 'end'
  size?: number
}

export function indexColumn<TData extends object = Record<string, unknown>>(
  options: IndexColumnOptions = {},
): TableColumnDef<TData> {
  const helper = createAppColumnHelper<TData>()
  const width = options.size ?? 56

  return helper.display({
    id: '__index__',
    header: () => (options.label ? resolveLabel(options.label) : m.table_index_column()),
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    size: width,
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

export interface ActionsColumnOptions<TData extends object> {
  label?: TextOrFn
  actions: readonly ActionDef<TData>[]
  size?: number
}

export function actionsColumn<TData extends object = Record<string, unknown>>(
  options: ActionsColumnOptions<TData>,
): TableColumnDef<TData> {
  const helper = createAppColumnHelper<TData>()
  const width = options.size ?? 112

  return helper.display({
    id: 'actions',
    header: () => resolveLabel(options.label) || m.table_actions_header(),
    enableHiding: false,
    enableSorting: false,
    enableResizing: false,
    size: width,
    minSize: width,
    maxSize: width,
    meta: {
      align: 'end',
      exportable: false,
    },
    cell: ({ row }) =>
      h(CellActions<TData>, {
        row: row.original,
        actions: options.actions,
      }),
  })
}

export interface CustomColumnOptions<TData extends object, TValue = unknown> extends BaseColumnOptions<TData, TValue> {
  cell: (ctx: CellContext<AdminTableFeatures, TData, TValue>) => VNodeChild
  withShell?: boolean
}

export function customColumn<TData extends object = Record<string, unknown>, TValue = unknown>(
  keyOrId: string,
  options: CustomColumnOptions<TData, TValue>,
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, cellCtx, shellOptions }) => {
      const typedCtx = cellCtx as unknown as CellContext<AdminTableFeatures, TData, TValue>
      const node = options.cell(typedCtx)
      if (!options.withShell) return node
      return renderCellShell(row, value, node, shellOptions)
    },
  })
}
