import { h, type Component, type VNodeChild } from 'vue'
import { RouterLink } from 'vue-router'
import { createColumnHelper, type CellContext, type ColumnDef } from '@tanstack/vue-table'
import { Copy } from '@lucide/vue'
import { notify } from '@/components/notification'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { i18n } from '@/locales'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import type { TableColumnMeta, TableSummarizerConfig } from '../types'

export type CopyableMode = 'always' | 'hover'
export type StatusDotTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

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
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-destructive',
  info: 'bg-sky-500',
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

export async function copyTextWithToast(text: string, customMessage?: string): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    }
    notify.success(customMessage || i18n.global.t('table.copyable.copied'))
  } catch {
    notify.error(i18n.global.t('table.copyable.failed'))
  }
}

function renderCopyButton(text: string, mode: CopyableMode, customMessage?: string): VNodeChild {
  const label = i18n.global.t('table.copyable.copyAria', { value: text })
  return h(
    'button',
    {
      type: 'button',
      class: cn(
        'inline-flex shrink-0 items-center rounded p-0.5 text-muted-foreground transition-all hover:bg-muted hover:text-foreground',
        mode === 'hover' && 'opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100',
      ),
      'aria-label': label,
      title: i18n.global.t('table.copyable.copyTooltip'),
      onClick: (event: MouseEvent) => {
        event.stopPropagation()
        void copyTextWithToast(text, customMessage)
      },
    },
    h(Copy, { class: 'size-3' }),
  )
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
    const roundedClass = leading.circular === false ? 'rounded-md after:rounded-md' : undefined
    return h(Avatar, { size: 'sm', class: cn('shrink-0', roundedClass) }, () => [
      imageSrc ? h(AvatarImage, { src: imageSrc, alt: fallbackText ?? '' }) : null,
      h(AvatarFallback, { class: cn('text-[10px] font-medium', roundedClass) }, () => fallbackText),
    ])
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
    overlayNode = h(TooltipProvider, { delayDuration: 250 }, () =>
      h(Tooltip, null, () => [
        h(TooltipTrigger, { asChild: true }, () =>
          h('span', { class: 'inline-flex max-w-full' }, inlineRow),
        ),
        h(TooltipContent, null, () => tooltipText),
      ]),
    )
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
