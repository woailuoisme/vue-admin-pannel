import { h, type Component, type VNodeChild } from 'vue'
import { RouterLink } from 'vue-router'
import { createColumnHelper, type CellContext, type ColumnDef } from '@tanstack/vue-table'
import { notify } from '@/components/notification'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { i18n } from '@/locales'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import type { SummaryType, TableColumnMeta, TableSummarizerConfig } from '../types'
import CellCopyButton from './CellCopyButton.vue'
import CellImageThumb from './CellImageThumb.vue'

export type CopyableMode = 'always' | 'hover'
export type StatusDotTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
export type ImageColumnShape = 'rounded' | 'circle' | 'square'
export type ImageColumnAspect = 'square' | 'landscape' | 'video' | 'portrait'
export type ImageColumnSize = 'sm' | 'default' | 'lg'
export type ImageColumnLayout = 'stacked' | 'strip'

export interface CellImageItem {
  src: string
  alt?: string
}

export type CellImageInput =
  | string
  | {
      src?: string | null
      url?: string | null
      alt?: string | null
    }

export interface CopyableOption<TData> {
  format?: (row: TData) => string
  message?: string
  mode?: CopyableMode
}

export interface DescriptionOption<TData> {
  text: (row: TData) => string | undefined
  position?: 'above' | 'below'
}

export interface LeadingAvatarOption<TData, TValue = unknown> {
  image?: string | ((value: TValue, row: TData) => string | undefined)
  fallback?: string | ((value: TValue, row: TData) => string | undefined)
  circular?: boolean
  icon?: Component
}

export interface CommonColumnOptions<TData extends object, TValue = unknown> {
  id?: string
  accessorKey?: keyof TData & string
  accessorFn?: (row: TData) => TValue
  header: string | (() => string)
  headerTooltip?: string | (() => string)
  sortable?: boolean
  hideable?: boolean
  resizable?: boolean
  pinnable?: boolean
  size?: number
  minSize?: number
  maxSize?: number
  align?: 'start' | 'center' | 'end'
  wrap?: boolean
  truncate?: boolean
  placeholder?: string
  description?: ((row: TData) => string | undefined) | DescriptionOption<TData>
  tooltip?: string | ((row: TData) => string | undefined)
  hoverCard?: (row: TData) => VNodeChild
  leading?: LeadingAvatarOption<TData, TValue>
  statusDot?: StatusDotTone | ((value: TValue, row: TData) => StatusDotTone | undefined)
  to?: string | ((row: TData) => string | undefined)
  copyable?: boolean | CopyableMode | CopyableOption<TData>
  summarizers?: readonly TableSummarizerConfig<TData>[]
  exportable?: boolean
  exportValue?: (row: TData) => string | number | boolean | null | undefined
}

export const STATUS_DOT_CLASSES: Record<StatusDotTone, string> = {
  success: 'bg-chart-2',
  warning: 'bg-chart-1',
  danger: 'bg-destructive',
  info: 'bg-primary',
  neutral: 'bg-muted-foreground/50',
}

export function resolveHeaderText(header: string | (() => string)): string {
  return typeof header === 'function' ? header() : header
}

export function resolveIconComponent<TArgs extends unknown[]>(
  icon: Component | undefined,
  resolveIcon: ((...args: TArgs) => Component | undefined) | undefined,
  ...args: TArgs
): Component | undefined {
  return resolveIcon ? resolveIcon(...args) : icon
}

export function renderStatusDot(tone: StatusDotTone | undefined): VNodeChild {
  if (!tone) return null
  return h('span', {
    class: cn('inline-block size-2 shrink-0 rounded-full', STATUS_DOT_CLASSES[tone]),
    'aria-hidden': 'true',
  })
}

export function buildColumnMeta<TData extends object>(
  options: Pick<
    CommonColumnOptions<TData>,
    'align' | 'wrap' | 'truncate' | 'headerTooltip' | 'summarizers' | 'exportable' | 'exportValue'
  >,
): TableColumnMeta<TData> {
  return {
    align: options.align,
    wrap: options.wrap,
    truncate: options.truncate,
    headerTooltip:
      typeof options.headerTooltip === 'function' ? options.headerTooltip() : options.headerTooltip,
    summarizers: options.summarizers,
    exportable: options.exportable,
    exportValue: options.exportValue,
  }
}

/** 复制文本并反馈结果；剪贴板不可用时返回失败，避免出现「已复制」的假成功 */
export async function copyTextWithToast(text: string, customMessage?: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      throw new Error('Clipboard API unavailable')
    }
    await navigator.clipboard.writeText(text)
    notify.success(customMessage || i18n.global.t('table.copyable.copied'))
    return true
  } catch {
    notify.error(i18n.global.t('table.copyable.failed'))
    return false
  }
}

export function buildFormattedSummarizers<TData extends object>(
  idPrefix: string,
  types: readonly SummaryType[] | undefined,
  options: {
    accessorFn?: (row: TData) => unknown
    accessorKey?: string
    formatValue: (value: number) => string
    customSummarizers?: readonly TableSummarizerConfig<TData>[]
  },
): readonly TableSummarizerConfig<TData>[] | undefined {
  if (options.customSummarizers) return options.customSummarizers
  if (!types?.length) return undefined

  return types.map((type) => ({
    id: `${idPrefix}-${type}`,
    type,
    accessor: options.accessorFn
      ? (row: TData) => Number(options.accessorFn!(row))
      : options.accessorKey
        ? (row: TData) => Number((row as Record<string, unknown>)[options.accessorKey!])
        : undefined,
    formatter: (v) => {
      if (v === null) return '—'
      if (typeof v === 'number') return type === 'count' ? String(v) : options.formatValue(v)
      return `${options.formatValue(v.min)} ~ ${options.formatValue(v.max)}`
    },
  }))
}

function renderCopyButton(text: string, mode: CopyableMode, customMessage?: string): VNodeChild {
  return h(CellCopyButton, { text, mode, customMessage })
}

function renderLeadingNode<TData extends object, TValue>(
  row: TData,
  rawValue: TValue,
  leading: LeadingAvatarOption<TData, TValue>,
): VNodeChild {
  const imageSrc =
    typeof leading.image === 'function' ? leading.image(rawValue, row) : leading.image
  const fallbackText =
    typeof leading.fallback === 'function'
      ? leading.fallback(rawValue, row)
      : (leading.fallback ?? '')

  if (imageSrc || fallbackText) {
    return h(CellImageThumb, {
      src: imageSrc,
      alt: fallbackText,
      fallback: fallbackText,
      shape: leading.circular === false ? 'rounded' : 'circle',
      aspect: 'square',
      size: 'sm',
      interactive: false,
    })
  }

  if (leading.icon) {
    return h(leading.icon, { class: 'size-4 shrink-0 text-muted-foreground' })
  }
  return null
}

export function wrapCellContent<TData extends object, TValue = unknown>(
  row: TData,
  rawValue: TValue,
  coreNode: VNodeChild,
  options: Pick<
    CommonColumnOptions<TData, TValue>,
    | 'align'
    | 'wrap'
    | 'truncate'
    | 'placeholder'
    | 'description'
    | 'tooltip'
    | 'hoverCard'
    | 'leading'
    | 'statusDot'
    | 'to'
    | 'copyable'
  >,
  autoTooltip?: string,
): VNodeChild {
  const isEmpty = rawValue === null || rawValue === undefined || rawValue === ''
  const rawMain: VNodeChild =
    isEmpty && options.placeholder !== undefined
      ? h('span', { class: 'text-muted-foreground' }, options.placeholder)
      : coreNode

  const linkTarget = !isEmpty
    ? typeof options.to === 'function'
      ? options.to(row)
      : options.to
    : undefined

  const mainNode: VNodeChild = linkTarget
    ? h(
        RouterLink,
        {
          to: linkTarget,
          class: 'font-medium text-foreground underline-offset-4 hover:underline',
          onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        () => rawMain,
      )
    : rawMain

  const tone =
    typeof options.statusDot === 'function' ? options.statusDot(rawValue, row) : options.statusDot
  const statusDotNode = renderStatusDot(tone)

  let copyNode: VNodeChild = null
  if (options.copyable && !isEmpty) {
    const copyConfig = typeof options.copyable === 'object' ? options.copyable : undefined
    const copyMode: CopyableMode =
      options.copyable === 'hover' ? 'hover' : (copyConfig?.mode ?? 'always')
    const copyText = copyConfig?.format ? copyConfig.format(row) : String(rawValue)
    if (copyText) {
      copyNode = renderCopyButton(copyText, copyMode, copyConfig?.message)
    }
  }

  const alignClass =
    options.align === 'end'
      ? 'justify-end text-right'
      : options.align === 'center'
        ? 'justify-center text-center'
        : 'justify-start text-left'

  const inlineRow = h(
    'div',
    {
      class: cn(
        'group/cell inline-flex max-w-full items-center gap-1.5',
        alignClass,
        options.wrap ? 'whitespace-normal break-words' : 'min-w-0',
        options.truncate && 'truncate',
      ),
    },
    [statusDotNode, mainNode, copyNode],
  )

  let tooltipText = typeof options.tooltip === 'function' ? options.tooltip(row) : options.tooltip
  if (!tooltipText && autoTooltip) {
    tooltipText = autoTooltip
  }

  const hoverContent = options.hoverCard?.(row)
  let overlayNode: VNodeChild = inlineRow
  if (hoverContent) {
    overlayNode = h(HoverCard, { openDelay: 200, closeDelay: 100 }, () => [
      h(HoverCardTrigger, { asChild: true }, () =>
        h('span', { class: 'inline-flex max-w-full' }, inlineRow),
      ),
      h(HoverCardContent, { class: 'w-72 text-xs' }, () => hoverContent),
    ])
  } else if (tooltipText) {
    overlayNode = h(Tooltip, null, () => [
      h(TooltipTrigger, { asChild: true }, () =>
        h('span', { class: 'inline-flex max-w-full' }, inlineRow),
      ),
      h(TooltipContent, null, () => tooltipText),
    ])
  }

  const descOpt = options.description
  const descText =
    typeof descOpt === 'function' ? descOpt(row) : descOpt ? descOpt.text(row) : undefined
  const descPosition = typeof descOpt === 'object' ? (descOpt.position ?? 'below') : 'below'

  const colAlignClass =
    options.align === 'end'
      ? 'items-end text-right'
      : options.align === 'center'
        ? 'items-center text-center'
        : 'items-start text-left'

  const stackedBody: VNodeChild = descText
    ? h(
        'div',
        { class: cn('flex min-w-0 flex-col gap-0.5', colAlignClass) },
        descPosition === 'above'
          ? [
              h('span', { class: 'text-xs leading-tight text-muted-foreground' }, descText),
              overlayNode,
            ]
          : [
              overlayNode,
              h('span', { class: 'text-xs leading-tight text-muted-foreground' }, descText),
            ],
      )
    : overlayNode

  if (!options.leading) {
    return stackedBody
  }

  const leadingNode = renderLeadingNode(row, rawValue, options.leading)
  if (!leadingNode) {
    return stackedBody
  }

  return h('div', { class: cn('flex min-w-0 items-center gap-2.5', alignClass) }, [
    leadingNode,
    stackedBody,
  ])
}

export function createAccessorColumn<TData extends object, TValue = unknown>(
  options: CommonColumnOptions<TData, TValue>,
  renderCell: (ctx: CellContext<AdminTableFeatures, TData, TValue>) => VNodeChild,
  // eslint-disable-next-line typescript/no-explicit-any
): ColumnDef<AdminTableFeatures, TData, any> {
  const helper = createColumnHelper<AdminTableFeatures, TData>()
  const columnId = options.id ?? options.accessorKey
  const baseProps = {
    header: () => resolveHeaderText(options.header),
    enableSorting: options.sortable ?? false,
    enableHiding: options.hideable ?? true,
    enableResizing: options.resizable ?? true,
    enablePinning: options.pinnable ?? true,
    ...(options.size !== undefined ? { size: options.size } : {}),
    ...(options.minSize !== undefined ? { minSize: options.minSize } : {}),
    ...(options.maxSize !== undefined ? { maxSize: options.maxSize } : {}),
    meta: buildColumnMeta(options),
    cell: renderCell,
  }

  if (options.accessorFn) {
    if (!columnId) {
      throw new Error('Column definition using `accessorFn` requires an explicit `id`.')
    }
    return helper.accessor(options.accessorFn, { id: columnId, ...baseProps })
  }
  if (options.accessorKey) {
    // eslint-disable-next-line typescript/no-explicit-any
    return helper.accessor(options.accessorKey as any, {
      ...(columnId ? { id: columnId } : {}),
      ...baseProps,
    })
  }
  if (!columnId) {
    throw new Error('Column definition requires either `accessorKey`, `accessorFn`, or `id`.')
  }
  return helper.display({
    id: columnId,
    header: baseProps.header,
    enableSorting: baseProps.enableSorting,
    enableHiding: baseProps.enableHiding,
    enableResizing: baseProps.enableResizing,
    enablePinning: baseProps.enablePinning,
    ...(options.size !== undefined ? { size: options.size } : {}),
    ...(options.minSize !== undefined ? { minSize: options.minSize } : {}),
    ...(options.maxSize !== undefined ? { maxSize: options.maxSize } : {}),
    meta: baseProps.meta,
    cell: (ctx) => renderCell(ctx as unknown as CellContext<AdminTableFeatures, TData, TValue>),
  })
}
