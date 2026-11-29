import { h, type Component, type VNodeChild } from 'vue'
import { RouterLink } from 'vue-router'
import {
  CopyButton,
  ImageThumb,
  StatusDot,
  type CopyableMode,
  type StatusDotTone,
} from '@/components/display'
import { resolvePathValue } from '@/lib/path'
import { cn } from 'cn'
import type { SummaryType, TableSummarizerConfig } from '../types'
import CellOverlay from './CellOverlay.vue'

export type TextOrFn = string | (() => string)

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

export interface CellShellOptions<TData extends object, TValue = unknown> {
  align?: 'start' | 'center' | 'end'
  wrap?: boolean
  truncate?: boolean
  placeholder?: string
  prefix?: string | ((value: TValue, row: TData) => string | undefined)
  suffix?: string | ((value: TValue, row: TData) => string | undefined)
  description?: ((row: TData) => string | undefined) | DescriptionOption<TData>
  tooltip?: string | ((row: TData) => string | undefined)
  hoverCard?: (row: TData) => VNodeChild
  leading?: LeadingAvatarOption<TData, TValue>
  statusDot?: StatusDotTone | ((value: TValue, row: TData) => StatusDotTone | undefined)
  to?: string | ((row: TData) => string | undefined)
  copyable?: boolean | CopyableMode | CopyableOption<TData>
}

export function resolveText(value: TextOrFn | undefined): string {
  if (!value) return ''
  return typeof value === 'function' ? value() : value
}

export function resolveRowOption<TValue, TData, TResult>(
  option: TResult | ((value: TValue, row: TData) => TResult) | undefined,
  value: TValue,
  row: TData,
): TResult | undefined {
  if (option === undefined) return undefined
  return typeof option === 'function'
    ? (option as (v: TValue, r: TData) => TResult)(value, row)
    : option
}

export function resolveIconComponent<TArgs extends unknown[]>(
  icon: Component | undefined,
  resolveIcon: ((...args: TArgs) => Component | undefined) | undefined,
  ...args: TArgs
): Component | undefined {
  return resolveIcon ? resolveIcon(...args) : icon
}

export function isEmptyCellValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

export function renderStatusDot(tone: StatusDotTone | undefined): VNodeChild {
  if (!tone) return null
  return h(StatusDot, { tone })
}

export function resolveSummaryTypes(
  summary: boolean | readonly SummaryType[] | undefined,
): readonly SummaryType[] | undefined {
  if (summary === true) return ['sum', 'average']
  if (!summary || summary.length === 0) return undefined
  return summary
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

  const numericAccessor = options.accessorFn
    ? (row: TData) => Number(options.accessorFn!(row))
    : options.accessorKey
      ? (row: TData) => Number(resolvePathValue(row, options.accessorKey!))
      : undefined

  return types.map((type) => ({
    id: `${idPrefix}-${type}`,
    type,
    accessor: numericAccessor,
    formatter: (v) => {
      if (v === null) return '—'
      if (typeof v === 'number') return type === 'count' ? String(v) : options.formatValue(v)
      return `${options.formatValue(v.min)} ~ ${options.formatValue(v.max)}`
    },
  }))
}

function renderLeadingNode<TData extends object, TValue>(
  row: TData,
  rawValue: TValue,
  leading: LeadingAvatarOption<TData, TValue>,
): VNodeChild {
  const imageSrc = resolveRowOption(leading.image, rawValue, row)
  const fallbackText = resolveRowOption(leading.fallback, rawValue, row) ?? ''

  if (imageSrc || fallbackText) {
    return h(ImageThumb, {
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

function resolveCopyNode<TData extends object, TValue>(
  row: TData,
  rawValue: TValue,
  copyable: CellShellOptions<TData, TValue>['copyable'],
  isEmpty: boolean,
): VNodeChild {
  if (!copyable || isEmpty) return null
  const copyConfig = typeof copyable === 'object' ? copyable : undefined
  const mode: CopyableMode = copyable === 'hover' ? 'hover' : (copyConfig?.mode ?? 'always')
  const copyText = copyConfig?.format ? copyConfig.format(row) : String(rawValue)
  if (!copyText) return null
  return h(CopyButton, { text: copyText, mode, customMessage: copyConfig?.message })
}

function resolveAffixedNode<TData extends object, TValue>(
  row: TData,
  rawValue: TValue,
  coreNode: VNodeChild,
  options: Pick<CellShellOptions<TData, TValue>, 'placeholder' | 'prefix' | 'suffix' | 'to'>,
  isEmpty: boolean,
): VNodeChild {
  if (isEmpty && options.placeholder !== undefined) {
    return h('span', { class: 'text-muted-foreground' }, options.placeholder)
  }

  const prefixText = !isEmpty ? resolveRowOption(options.prefix, rawValue, row) : undefined
  const suffixText = !isEmpty ? resolveRowOption(options.suffix, rawValue, row) : undefined

  const content: VNodeChild =
    prefixText || suffixText
      ? h('span', { class: 'inline-flex items-baseline gap-1' }, [
          prefixText ? h('span', { class: 'text-xs text-muted-foreground' }, prefixText) : null,
          coreNode,
          suffixText ? h('span', { class: 'text-xs text-muted-foreground' }, suffixText) : null,
        ])
      : coreNode

  const linkTarget = !isEmpty
    ? typeof options.to === 'function'
      ? options.to(row)
      : options.to
    : undefined

  return linkTarget
    ? h(
        RouterLink,
        {
          to: linkTarget,
          class: 'font-medium text-foreground underline-offset-4 hover:underline',
          onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        () => content,
      )
    : content
}

/**
 * 轻量单元格外壳协调器：仅在存在附属装饰、描述行、浮层或前置头像时追加包装节点，
 * 避免对高频纯文本/数值单元格造成冗余组件或 DOM 嵌套开销。
 */
export function renderCellShell<TData extends object, TValue = unknown>(
  row: TData,
  rawValue: TValue,
  coreNode: VNodeChild,
  options: CellShellOptions<TData, TValue>,
  autoTooltip?: string,
): VNodeChild {
  const isEmpty = isEmptyCellValue(rawValue)
  const mainNode = resolveAffixedNode(row, rawValue, coreNode, options, isEmpty)
  const tone = resolveRowOption(options.statusDot, rawValue, row)
  const statusDotNode = renderStatusDot(tone)
  const copyNode = resolveCopyNode(row, rawValue, options.copyable, isEmpty)

  const tooltipText =
    (typeof options.tooltip === 'function' ? options.tooltip(row) : options.tooltip) || autoTooltip
  const hoverContent = options.hoverCard?.(row)

  const descOpt = options.description
  const descText =
    typeof descOpt === 'function' ? descOpt(row) : descOpt ? descOpt.text(row) : undefined
  const leadingNode = options.leading ? renderLeadingNode(row, rawValue, options.leading) : null

  if (!statusDotNode && !copyNode && !tooltipText && !hoverContent && !descText && !leadingNode) {
    return mainNode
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

  const overlayNode: VNodeChild =
    hoverContent || tooltipText
      ? h(
          CellOverlay,
          {
            tooltip: tooltipText,
            hoverContent,
          },
          () => inlineRow,
        )
      : inlineRow

  const colAlignClass =
    options.align === 'end'
      ? 'items-end text-right'
      : options.align === 'center'
        ? 'items-center text-center'
        : 'items-start text-left'

  const descPosition = typeof descOpt === 'object' ? (descOpt.position ?? 'below') : 'below'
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

  if (!leadingNode) {
    return stackedBody
  }

  return h('div', { class: cn('flex min-w-0 items-center gap-2.5', alignClass) }, [
    leadingNode,
    stackedBody,
  ])
}
