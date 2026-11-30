import { h, type VNodeChild } from 'vue'
import { createColumnHelper, type CellContext, type ColumnDef } from '@tanstack/vue-table'
import { Minus } from '@lucide/vue'
import { Checkbox } from '@/components/ui/checkbox'
import { i18n } from '@/locales'
import type { DeepKeyOf } from '@/lib/path'
import type { Action } from '@/components/action'
import type { AdminTableFeatures } from '../features'
import type { ColumnBuilderLike } from '../types'
import { BaseColumn } from './base-column'
import { renderCellShell, resolveText, type TextOrFn } from './cell-render'
import CellActions from './CellActions.vue'

export class SelectionColumn<
  TData extends object = Record<string, unknown>,
> implements ColumnBuilderLike<TData> {
  private allLabel: () => string = () => i18n.global.t('table.selectAll')
  private rowLabel: () => string = () => i18n.global.t('table.selectRow')
  private width = 40

  static make<TData extends object = Record<string, unknown>>(): SelectionColumn<TData> {
    return new SelectionColumn<TData>()
  }

  selectAllLabel(label: () => string): this {
    this.allLabel = label
    return this
  }

  selectRowLabel(label: () => string): this {
    this.rowLabel = label
    return this
  }

  size(width: number): this {
    this.width = width
    return this
  }

  toColumnDef(): ColumnDef<AdminTableFeatures, TData, unknown> {
    const helper = createColumnHelper<AdminTableFeatures, TData>()
    return helper.display({
      id: 'select',
      enableHiding: false,
      enableSorting: false,
      enableResizing: false,
      size: this.width,
      minSize: this.width,
      maxSize: this.width,
      meta: {
        exportable: false,
      },
      header: ({ table }) => {
        const allSelected = table.getIsAllPageRowsSelected()
        const someSelected = table.getIsSomePageRowsSelected()
        const modelValue: boolean | 'indeterminate' = allSelected
          ? true
          : someSelected
            ? 'indeterminate'
            : false

        return h(
          Checkbox,
          {
            modelValue,
            'aria-label': this.allLabel(),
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
            'aria-label': this.rowLabel(),
            'onUpdate:modelValue': (val: boolean | 'indeterminate') => {
              row.toggleSelected(Boolean(val))
            },
          }),
        ),
    })
  }
}

export class IndexColumn<
  TData extends object = Record<string, unknown>,
> implements ColumnBuilderLike<TData> {
  private headerText?: TextOrFn
  private cellAlign: 'start' | 'center' | 'end' = 'center'
  private width = 56

  static make<TData extends object = Record<string, unknown>>(
    header?: TextOrFn,
  ): IndexColumn<TData> {
    const col = new IndexColumn<TData>()
    if (header !== undefined) {
      col.headerText = header
    }
    return col
  }

  label(header: TextOrFn): this {
    this.headerText = header
    return this
  }

  align(alignment: 'start' | 'center' | 'end'): this {
    this.cellAlign = alignment
    return this
  }

  size(width: number): this {
    this.width = width
    return this
  }

  toColumnDef(): ColumnDef<AdminTableFeatures, TData, unknown> {
    const helper = createColumnHelper<AdminTableFeatures, TData>()
    return helper.display({
      id: '__index__',
      header: () =>
        this.headerText ? resolveText(this.headerText) : i18n.global.t('table.indexColumn'),
      enableSorting: false,
      enableHiding: false,
      enableResizing: false,
      size: this.width,
      meta: {
        align: this.cellAlign,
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
}

export class ActionsColumn<
  TData extends object = Record<string, unknown>,
> implements ColumnBuilderLike<TData> {
  private headerText: TextOrFn = ''
  private items: readonly Action<TData>[] = []
  private width = 112

  static make<TData extends object = Record<string, unknown>>(
    header?: TextOrFn,
  ): ActionsColumn<TData> {
    const col = new ActionsColumn<TData>()
    if (header !== undefined) {
      col.headerText = header
    }
    return col
  }

  label(header: TextOrFn): this {
    this.headerText = header
    return this
  }

  actions(items: readonly Action<TData>[]): this {
    this.items = items
    return this
  }

  size(width: number): this {
    this.width = width
    return this
  }

  toColumnDef(): ColumnDef<AdminTableFeatures, TData, unknown> {
    const helper = createColumnHelper<AdminTableFeatures, TData>()
    const columnActions = this.items as readonly Action<Record<string, unknown>>[]
    return helper.display({
      id: 'actions',
      header: () => resolveText(this.headerText) || i18n.global.t('table.actionsHeader'),
      enableHiding: false,
      enableSorting: false,
      enableResizing: false,
      size: this.width,
      minSize: this.width,
      maxSize: this.width,
      meta: {
        align: 'end',
        exportable: false,
      },
      cell: ({ row }) =>
        h(CellActions, {
          row: row.original as Record<string, unknown>,
          actions: columnActions,
        }),
    })
  }
}

export class CustomColumn<
  TData extends object = Record<string, unknown>,
  TValue = unknown,
> extends BaseColumn<TData, TValue> {
  private cellRenderer: (ctx: CellContext<AdminTableFeatures, TData, TValue>) => VNodeChild = ({
    getValue,
  }) => String(getValue() ?? '')
  private wrapInShell = false

  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    key: DeepKeyOf<TData>,
  ): CustomColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    id: string,
    accessorFn?: (row: TData) => TValue,
  ): CustomColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): CustomColumn<TData, TValue> {
    return new CustomColumn<TData, TValue>(keyOrId, accessorFn)
  }

  cell(renderer: (ctx: CellContext<AdminTableFeatures, TData, TValue>) => VNodeChild): this {
    this.cellRenderer = renderer
    return this
  }

  /** 可选启用统一的 Tooltip/Copyable/Description 单元格外壳包装 */
  withShell(enabled = true): this {
    this.wrapInShell = enabled
    return this
  }

  protected renderCell(
    row: TData,
    value: TValue,
    ctx: CellContext<AdminTableFeatures, TData, unknown>,
  ): VNodeChild {
    const typedCtx = ctx as unknown as CellContext<AdminTableFeatures, TData, TValue>
    const node = this.cellRenderer(typedCtx)
    if (!this.wrapInShell) {
      return node
    }
    return renderCellShell(row, value, node, this.getShellOptions())
  }
}
