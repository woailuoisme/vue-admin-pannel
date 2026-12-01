import type { VNodeChild } from 'vue'
import { createColumnHelper, type CellContext, type ColumnDef } from '@tanstack/vue-table'
import { resolvePathValue } from '@/lib/path'
import type { CopyableMode, StatusDotTone } from '@/components/display'
import type { AdminTableFeatures } from '../features'
import type {
  ColumnBuilderLike,
  TableColumnInput,
  TableColumnMeta,
  TableSummarizerConfig,
} from '../types'
import {
  isEmptyCellValue,
  resolveText,
  type CellShellOptions,
  type CopyableOption,
  type DescriptionOption,
  type LeadingAvatarOption,
  type TextOrFn,
} from './cell-render'

function isColumnBuilder<TData extends object>(
  item: TableColumnInput<TData>,
): item is ColumnBuilderLike<TData> {
  return typeof (item as ColumnBuilderLike<TData>).toColumnDef === 'function'
}

/** 将列构建器或原生 ColumnDef 列表统一编译为 TanStack Table ColumnDef 数组 */
export function resolveColumns<TData extends object>(
  items: readonly TableColumnInput<TData>[],
): ColumnDef<AdminTableFeatures, TData>[] {
  return items.map((item) => (isColumnBuilder(item) ? item.toColumnDef() : item))
}

export abstract class BaseColumn<
  TData extends object,
  TValue = unknown,
> implements ColumnBuilderLike<TData> {
  protected columnId: string
  protected readonly fieldKey?: string
  protected readonly customAccessorFn?: (row: TData) => TValue
  protected headerText: TextOrFn = ''
  protected headerTooltipText?: TextOrFn
  protected isSortable = false
  protected isToggleable = true
  protected isHiddenByDefault = false
  protected isResizable = true
  protected isPinnable = true
  protected columnSize?: number
  protected columnMinSize?: number
  protected columnMaxSize?: number
  protected cellAlign?: 'start' | 'center' | 'end'
  protected shouldWrap = false
  protected shouldTruncate = false
  protected hasDefault = false
  protected defaultVal?: TValue | ((row: TData) => TValue)
  protected placeholderText?: string
  protected prefixOpt?: string | ((value: TValue, row: TData) => string | undefined)
  protected suffixOpt?: string | ((value: TValue, row: TData) => string | undefined)
  protected descriptionOpt?: ((row: TData) => string | undefined) | DescriptionOption<TData>
  protected tooltipOpt?: string | ((row: TData) => string | undefined)
  protected hoverCardOpt?: (row: TData) => VNodeChild
  protected leadingOpt?: LeadingAvatarOption<TData, TValue>
  protected statusDotOpt?:
    | StatusDotTone
    | ((value: TValue, row: TData) => StatusDotTone | undefined)
  protected linkToOpt?: string | ((row: TData) => string | undefined)
  protected copyableOpt?: boolean | CopyableMode | CopyableOption<TData>
  protected customSummarizers?: readonly TableSummarizerConfig<TData>[]
  protected isExportable?: boolean
  protected exportValueFn?: (row: TData) => string | number | boolean | null | undefined

  protected constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    this.columnId = keyOrId
    this.fieldKey = accessorFn ? undefined : keyOrId
    this.customAccessorFn = accessorFn
  }

  /** 显式覆盖列 ID（同一字段以不同形态展示多列时使用） */
  id(columnId: string): this {
    this.columnId = columnId
    return this
  }

  /** 设置列标题文案或响应式国际化 Getter */
  label(header: TextOrFn): this {
    this.headerText = header
    return this
  }

  headerTooltip(tooltip: TextOrFn): this {
    this.headerTooltipText = tooltip
    return this
  }

  sortable(enabled = true): this {
    this.isSortable = enabled
    return this
  }

  toggleable(enabled = true): this {
    this.isToggleable = enabled
    return this
  }

  hiddenByDefault(hidden = true): this {
    this.isHiddenByDefault = hidden
    return this
  }

  resizable(enabled = true): this {
    this.isResizable = enabled
    return this
  }

  pinnable(enabled = true): this {
    this.isPinnable = enabled
    return this
  }

  size(width: number): this {
    this.columnSize = width
    return this
  }

  minSize(width: number): this {
    this.columnMinSize = width
    return this
  }

  maxSize(width: number): this {
    this.columnMaxSize = width
    return this
  }

  align(alignment: 'start' | 'center' | 'end'): this {
    this.cellAlign = alignment
    return this
  }

  wrap(enabled = true): this {
    this.shouldWrap = enabled
    return this
  }

  truncate(enabled = true): this {
    this.shouldTruncate = enabled
    return this
  }

  /** 空值时回退为真实默认值并继续参与后续格式化渲染（区别于仅视觉占位的 `placeholder`） */
  default(value: TValue | ((row: TData) => TValue)): this {
    this.hasDefault = true
    this.defaultVal = value
    return this
  }

  /** 空值时显示的弱化纯文本占位符 */
  placeholder(text: string): this {
    this.placeholderText = text
    return this
  }

  prefix(value: string | ((value: TValue, row: TData) => string | undefined)): this {
    this.prefixOpt = value
    return this
  }

  suffix(value: string | ((value: TValue, row: TData) => string | undefined)): this {
    this.suffixOpt = value
    return this
  }

  description(option: ((row: TData) => string | undefined) | DescriptionOption<TData>): this {
    this.descriptionOpt = option
    return this
  }

  tooltip(value: string | ((row: TData) => string | undefined)): this {
    this.tooltipOpt = value
    return this
  }

  hoverCard(renderer: (row: TData) => VNodeChild): this {
    this.hoverCardOpt = renderer
    return this
  }

  leading(option: LeadingAvatarOption<TData, TValue>): this {
    this.leadingOpt = option
    return this
  }

  statusDot(
    tone: StatusDotTone | ((value: TValue, row: TData) => StatusDotTone | undefined),
  ): this {
    this.statusDotOpt = tone
    return this
  }

  to(target: string | ((row: TData) => string | undefined)): this {
    this.linkToOpt = target
    return this
  }

  copyable(option: boolean | CopyableMode | CopyableOption<TData> = true): this {
    this.copyableOpt = option
    return this
  }

  summarizers(configs: readonly TableSummarizerConfig<TData>[]): this {
    this.customSummarizers = configs
    return this
  }

  exportable(enabled = true): this {
    this.isExportable = enabled
    return this
  }

  exportUsing(formatter: (row: TData) => string | number | boolean | null | undefined): this {
    this.isExportable = true
    this.exportValueFn = formatter
    return this
  }

  protected resolveRawValue(row: TData): TValue {
    const raw = this.customAccessorFn
      ? this.customAccessorFn(row)
      : ((this.fieldKey ? resolvePathValue(row, this.fieldKey) : undefined) as TValue)

    if (this.hasDefault && isEmptyCellValue(raw)) {
      return typeof this.defaultVal === 'function'
        ? (this.defaultVal as (r: TData) => TValue)(row)
        : (this.defaultVal as TValue)
    }
    return raw
  }

  protected resolveSummarizers(): readonly TableSummarizerConfig<TData>[] | undefined {
    return this.customSummarizers
  }

  protected getShellOptions(
    overrides?: Partial<CellShellOptions<TData, TValue>>,
  ): CellShellOptions<TData, TValue> {
    return {
      align: this.cellAlign,
      wrap: this.shouldWrap,
      truncate: this.shouldTruncate,
      placeholder: this.placeholderText,
      prefix: this.prefixOpt,
      suffix: this.suffixOpt,
      description: this.descriptionOpt,
      tooltip: this.tooltipOpt,
      hoverCard: this.hoverCardOpt,
      leading: this.leadingOpt,
      statusDot: this.statusDotOpt,
      to: this.linkToOpt,
      copyable: this.copyableOpt,
      ...overrides,
    }
  }

  protected getExportFormatter():
    | ((row: TData) => string | number | boolean | null | undefined)
    | undefined {
    return this.exportValueFn
  }

  protected buildMeta(accessor?: (row: TData) => unknown): TableColumnMeta<TData> {
    return {
      align: this.cellAlign,
      wrap: this.shouldWrap,
      truncate: this.shouldTruncate,
      headerTooltip: resolveText(this.headerTooltipText) || undefined,
      defaultHidden: this.isHiddenByDefault || undefined,
      accessor,
      summarizers: this.resolveSummarizers(),
      exportable: this.isExportable,
      exportValue: this.getExportFormatter(),
    }
  }

  protected abstract renderCell(
    row: TData,
    value: TValue,
    ctx: CellContext<AdminTableFeatures, TData, unknown>,
  ): VNodeChild

  toColumnDef(): ColumnDef<AdminTableFeatures, TData, unknown> {
    const helper = createColumnHelper<AdminTableFeatures, TData>()
    const accessor = (row: TData): unknown => this.resolveRawValue(row)

    return helper.accessor(accessor, {
      id: this.columnId,
      header: () => resolveText(this.headerText),
      enableSorting: this.isSortable,
      enableHiding: this.isToggleable,
      enableResizing: this.isResizable,
      enablePinning: this.isPinnable,
      ...(this.columnSize !== undefined ? { size: this.columnSize } : {}),
      ...(this.columnMinSize !== undefined ? { minSize: this.columnMinSize } : {}),
      ...(this.columnMaxSize !== undefined ? { maxSize: this.columnMaxSize } : {}),
      meta: this.buildMeta(accessor),
      cell: (ctx) => this.renderCell(ctx.row.original, ctx.getValue() as TValue, ctx),
    })
  }
}
