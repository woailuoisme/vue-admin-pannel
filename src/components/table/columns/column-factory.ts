import type { VNodeChild } from 'vue'
import type { CellContext } from '@tanstack/vue-table'
import { isEmptyDisplayValue, type CopyableMode, type StatusDotTone } from '@/components/display'
import { resolvePathValue } from '@/lib/path'
import { resolveLabel } from '@/lib/reactive'
import { createAppColumnHelper, type AdminTableFeatures } from '../features'
import type { TableColumnDef, TableColumnMeta, TableSummarizerConfig } from '../types'
import type { CellShellOptions, CopyableOption, DescriptionOption, LeadingAvatarOption, TextOrFn } from './cell-render'

export interface BaseColumnOptions<TData extends object, TValue = unknown> {
  id?: string
  accessor?: (row: TData) => TValue
  label?: TextOrFn
  headerTooltip?: TextOrFn
  sortable?: boolean
  toggleable?: boolean
  hiddenByDefault?: boolean
  resizable?: boolean
  pinnable?: boolean
  size?: number
  minSize?: number
  maxSize?: number
  align?: 'start' | 'center' | 'end'
  wrap?: boolean
  truncate?: boolean
  defaultValue?: TValue | ((row: TData) => TValue)
  placeholder?: TextOrFn
  prefix?: string | ((value: TValue, row: TData) => string | undefined)
  suffix?: string | ((value: TValue, row: TData) => string | undefined)
  description?: ((row: TData) => string | undefined) | DescriptionOption<TData>
  tooltip?: string | ((row: TData) => string | undefined)
  hoverCard?: (row: TData) => VNodeChild
  leading?: LeadingAvatarOption<TData, TValue>
  statusDot?: StatusDotTone | ((value: TValue, row: TData) => StatusDotTone | undefined)
  to?: string | ((row: TData) => string | undefined)
  copyable?: boolean | CopyableMode | CopyableOption<TData>
  summarizers?: readonly TableSummarizerConfig<TData>[]
  exportable?: boolean
}

export function resolveColumnRawValue<TData extends object, TValue = unknown>(
  keyOrId: string,
  options: BaseColumnOptions<TData, TValue>,
  row: TData,
): TValue {
  const raw = options.accessor ? options.accessor(row) : (resolvePathValue(row, keyOrId) as TValue)
  if ('defaultValue' in options && isEmptyDisplayValue(raw)) {
    return typeof options.defaultValue === 'function'
      ? (options.defaultValue as (r: TData) => TValue)(row)
      : (options.defaultValue as TValue)
  }
  return raw
}

export function buildCellShellOptions<TData extends object, TValue = unknown>(
  options: BaseColumnOptions<TData, TValue>,
  overrides?: Partial<CellShellOptions<TData, TValue>>,
): CellShellOptions<TData, TValue> {
  return {
    align: options.align,
    wrap: options.wrap,
    truncate: options.truncate,
    placeholder: options.placeholder,
    prefix: options.prefix,
    suffix: options.suffix,
    description: options.description,
    tooltip: options.tooltip,
    hoverCard: options.hoverCard,
    leading: options.leading,
    statusDot: options.statusDot,
    to: options.to,
    copyable: options.copyable,
    ...overrides,
  }
}

export interface CreateColumnDefConfig<TData extends object, TValue = unknown> {
  defaultAlign?: 'start' | 'center' | 'end'
  defaultPlaceholder?: TextOrFn
  resolveSummarizers?: (
    fieldKey: string | undefined,
    options: BaseColumnOptions<TData, TValue>,
  ) => readonly TableSummarizerConfig<TData>[] | undefined
  renderCell: (ctx: {
    row: TData
    value: TValue
    cellCtx: CellContext<AdminTableFeatures, TData, unknown>
    options: BaseColumnOptions<TData, TValue>
    shellOptions: CellShellOptions<TData, TValue>
  }) => VNodeChild
}

export function createColumnDef<TData extends object, TValue = unknown>(
  keyOrId: string,
  rawOptions: BaseColumnOptions<TData, TValue>,
  config: CreateColumnDefConfig<TData, TValue>,
): TableColumnDef<TData> {
  const options: BaseColumnOptions<TData, TValue> = {
    ...rawOptions,
    align: rawOptions.align ?? config.defaultAlign,
    placeholder: rawOptions.placeholder ?? config.defaultPlaceholder,
  }
  const helper = createAppColumnHelper<TData>()
  const columnId = options.id ?? keyOrId
  const fieldKey = options.accessor ? undefined : keyOrId
  const accessor = (row: TData): unknown => resolveColumnRawValue(keyOrId, options, row)
  const shellOptions = buildCellShellOptions(options)

  const summarizers = config.resolveSummarizers ? config.resolveSummarizers(fieldKey, options) : options.summarizers

  const meta: TableColumnMeta<TData> = {
    align: options.align,
    wrap: options.wrap,
    truncate: options.truncate,
    headerTooltip: resolveLabel(options.headerTooltip) || undefined,
    defaultHidden: options.hiddenByDefault || undefined,
    accessor,
    summarizers,
    exportable: options.exportable,
  }

  return helper.accessor(accessor, {
    id: columnId,
    header: () => resolveLabel(options.label),
    enableSorting: options.sortable ?? false,
    enableHiding: options.toggleable ?? true,
    enableResizing: options.resizable ?? true,
    enablePinning: options.pinnable ?? true,
    ...(options.size !== undefined ? { size: options.size } : {}),
    ...(options.minSize !== undefined ? { minSize: options.minSize } : {}),
    ...(options.maxSize !== undefined ? { maxSize: options.maxSize } : {}),
    meta,
    cell: (cellCtx) =>
      config.renderCell({
        row: cellCtx.row.original,
        value: cellCtx.getValue() as TValue,
        cellCtx,
        options,
        shellOptions,
      }),
  })
}
