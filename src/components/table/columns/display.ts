import { h, type Component, type VNodeChild } from 'vue'
import { CheckCircle2, ExternalLink, Mail, Phone, XCircle } from '@lucide/vue'
import { compact } from 'es-toolkit/array'
import { Badge, type BadgeVariants } from '@/components/ui/badge'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { i18n } from '@/locales'
import { cn } from 'cn'
import {
  createAccessorColumn,
  resolveHeaderText,
  resolveIconComponent,
  wrapCellContent,
  type CellImageInput,
  type CellImageItem,
  type CommonColumnOptions,
  type ImageColumnAspect,
  type ImageColumnLayout,
  type ImageColumnShape,
  type ImageColumnSize,
  type StatusDotTone,
} from './cell-wrapper'
import CellImageGallery from './CellImageGallery.vue'

export interface TextColumnBadgeOptions<TData, TValue> {
  variant?: BadgeVariants['variant'] | ((value: TValue, row: TData) => BadgeVariants['variant'])
  label?: (value: TValue, row: TData) => string
}

export interface TextColumnOptions<
  TData extends object,
  TValue = unknown,
> extends CommonColumnOptions<TData, TValue> {
  format?: (value: TValue, row: TData) => string
  badge?: boolean | TextColumnBadgeOptions<TData, TValue>
  icon?: Component
  resolveIcon?: (value: TValue, row: TData) => Component | undefined
  iconPosition?: 'before' | 'after'
  limit?: number
  /** Collapse multi-tag arrays to at most N pills + HoverCard "+M" badge */
  limitList?: number
  mono?: boolean
  numeric?: boolean
  cellClass?: string | ((value: TValue, row: TData) => string)
}

export function textColumn<TData extends object, TValue = unknown>(
  options: TextColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original

    if (Array.isArray(raw)) {
      const items = compact(raw.map(String))
      const listLimit = options.limitList ?? 3
      const visible = items.slice(0, listLimit)
      const overflow = Math.max(items.length - visible.length, 0)
      const overflowBadge =
        overflow > 0
          ? h(HoverCard, { openDelay: 180, closeDelay: 100 }, () => [
              h(HoverCardTrigger, { asChild: true }, () =>
                h(Badge, { variant: 'outline', class: 'cursor-default' }, () => `+${overflow}`),
              ),
              h(HoverCardContent, { class: 'w-64' }, () =>
                h(
                  'div',
                  { class: 'flex flex-wrap gap-1.5' },
                  items.map((item) => h(Badge, { variant: 'secondary' }, () => item)),
                ),
              ),
            ])
          : null

      const coreListNode = h('div', { class: 'flex flex-wrap items-center gap-1' }, [
        ...visible.map((item) => h(Badge, { variant: 'secondary' }, () => item)),
        overflowBadge,
      ])
      return wrapCellContent(
        original,
        (items.length > 0 ? raw : null) as TValue,
        coreListNode,
        options,
      )
    }

    const formatted = options.format
      ? options.format(raw, original)
      : raw == null
        ? ''
        : String(raw)
    const isTruncated =
      typeof options.limit === 'number' && options.limit > 0 && formatted.length > options.limit
    const displayText = isTruncated ? `${formatted.slice(0, options.limit)}…` : formatted
    const IconComp = resolveIconComponent(options.icon, options.resolveIcon, raw, original)
    const customClass =
      typeof options.cellClass === 'function' ? options.cellClass(raw, original) : options.cellClass

    let coreNode: VNodeChild
    if (options.badge) {
      const badgeCfg = typeof options.badge === 'object' ? options.badge : undefined
      const variant =
        typeof badgeCfg?.variant === 'function'
          ? badgeCfg.variant(raw, original)
          : (badgeCfg?.variant ?? 'secondary')
      const badgeText = badgeCfg?.label ? badgeCfg.label(raw, original) : displayText
      const iconPos = options.iconPosition ?? 'before'
      coreNode = h(Badge, { variant, class: customClass }, () => [
        IconComp && iconPos === 'before' ? h(IconComp, { 'data-icon': 'inline-start' }) : null,
        badgeText,
        IconComp && iconPos === 'after' ? h(IconComp, { 'data-icon': 'inline-end' }) : null,
      ])
    } else {
      const iconPos = options.iconPosition ?? 'before'
      const textSpan = h(
        'span',
        {
          class: cn(
            options.mono && 'font-mono text-xs',
            options.numeric && 'tabular-nums',
            options.truncate && 'truncate',
            customClass,
          ),
        },
        displayText,
      )
      coreNode = IconComp
        ? h(
            'span',
            { class: 'inline-flex items-center gap-1.5' },
            iconPos === 'after'
              ? [textSpan, h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' })]
              : [h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' }), textSpan],
          )
        : textSpan
    }

    return wrapCellContent(original, raw, coreNode, options, isTruncated ? formatted : undefined)
  })
}

export interface StatusColumnEntry {
  label: string | (() => string)
  variant?: BadgeVariants['variant']
  dot?: StatusDotTone
  icon?: Component
}

export interface StatusColumnOptions<
  TData extends object,
  TValue extends string = string,
> extends CommonColumnOptions<TData, TValue> {
  options:
    | Partial<Record<TValue, StatusColumnEntry>>
    | ((row: TData) => Partial<Record<TValue, StatusColumnEntry>>)
  fallbackLabel?: string | ((value: TValue, row: TData) => string)
}

export function statusColumn<TData extends object, TValue extends string = string>(
  options: StatusColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const map = typeof options.options === 'function' ? options.options(original) : options.options
    const entry = raw != null ? map[raw] : undefined

    const labelText = entry
      ? typeof entry.label === 'function'
        ? entry.label()
        : entry.label
      : options.fallbackLabel
        ? typeof options.fallbackLabel === 'function'
          ? options.fallbackLabel(raw, original)
          : options.fallbackLabel
        : String(raw ?? '')

    const coreNode = h(Badge, { variant: entry?.variant ?? 'secondary' }, () => [
      entry?.icon ? h(entry.icon, { 'data-icon': 'inline-start' }) : null,
      labelText,
    ])

    return wrapCellContent(original, raw, coreNode, {
      ...options,
      statusDot: options.statusDot ?? entry?.dot,
    })
  })
}

export interface BooleanColumnOptions<
  TData extends object,
  TValue = boolean,
> extends CommonColumnOptions<TData, TValue> {
  variant?: 'badge' | 'icon' | 'text'
  trueLabel?: string | (() => string)
  falseLabel?: string | (() => string)
  trueIcon?: Component
  falseIcon?: Component
  trueBadgeVariant?: BadgeVariants['variant']
  falseBadgeVariant?: BadgeVariants['variant']
}

export function booleanColumn<TData extends object, TValue = boolean>(
  options: BooleanColumnOptions<TData, TValue>,
) {
  const mergedAlign = options.align ?? 'center'
  return createAccessorColumn<TData, TValue>(
    { ...options, align: mergedAlign },
    ({ getValue, row }) => {
      const raw = getValue()
      const original = row.original
      const truthy = Boolean(raw)
      const style = options.variant ?? 'badge'
      const labelText = truthy
        ? options.trueLabel
          ? typeof options.trueLabel === 'function'
            ? options.trueLabel()
            : options.trueLabel
          : i18n.global.t('table.ternary.yes')
        : options.falseLabel
          ? typeof options.falseLabel === 'function'
            ? options.falseLabel()
            : options.falseLabel
          : i18n.global.t('table.ternary.no')

      const IconComp = truthy ? (options.trueIcon ?? CheckCircle2) : (options.falseIcon ?? XCircle)

      let coreNode: VNodeChild
      if (style === 'icon') {
        coreNode = h('span', { class: 'inline-flex items-center gap-1.5', title: labelText }, [
          h(IconComp, {
            class: cn('size-4 shrink-0', truthy ? 'text-primary' : 'text-muted-foreground'),
            'aria-hidden': 'true',
          }),
          h('span', { class: 'sr-only' }, labelText),
        ])
      } else if (style === 'text') {
        coreNode = h(
          'span',
          {
            class: cn('text-sm', truthy ? 'font-medium text-foreground' : 'text-muted-foreground'),
          },
          labelText,
        )
      } else {
        coreNode = h(
          Badge,
          {
            variant: truthy
              ? (options.trueBadgeVariant ?? 'secondary')
              : (options.falseBadgeVariant ?? 'outline'),
          },
          () => [h(IconComp, { 'data-icon': 'inline-start' }), labelText],
        )
      }

      return wrapCellContent(original, raw, coreNode, {
        ...options,
        align: mergedAlign,
      })
    },
  )
}

export interface LinkColumnOptions<
  TData extends object,
  TValue = string | null,
> extends CommonColumnOptions<TData, TValue> {
  kind?: 'url' | 'email' | 'phone'
  href?: (value: TValue, row: TData) => string | undefined
  label?: (value: TValue, row: TData) => string
  external?: boolean
  stripProtocol?: boolean
}

export function linkColumn<TData extends object, TValue = string | null>(
  options: LinkColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const rawStr = raw == null ? '' : String(raw).trim()
    const kind = options.kind ?? 'url'
    const external = options.external ?? kind === 'url'

    let targetHref = options.href ? options.href(raw, original) : rawStr
    if (targetHref) {
      if (kind === 'email' && !targetHref.startsWith('mailto:')) {
        targetHref = `mailto:${targetHref}`
      } else if (kind === 'phone' && !targetHref.startsWith('tel:')) {
        targetHref = `tel:${targetHref}`
      } else if (kind === 'url' && !/^(https?:\/\/|\/|mailto:|tel:)/i.test(targetHref)) {
        targetHref = `https://${targetHref}`
      }
    }

    let displayText = options.label ? options.label(raw, original) : rawStr
    if (options.stripProtocol && kind === 'url') {
      displayText = displayText.replace(/^https?:\/\//i, '').replace(/\/$/, '')
    }

    const LeadingIcon = kind === 'email' ? Mail : kind === 'phone' ? Phone : null
    const coreNode = targetHref
      ? h(
          'a',
          {
            href: targetHref,
            ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
            class:
              'inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline',
            onClick: (event: MouseEvent) => event.stopPropagation(),
          },
          [
            LeadingIcon
              ? h(LeadingIcon, { class: 'size-3.5 shrink-0 text-muted-foreground' })
              : null,
            h('span', { class: 'truncate' }, displayText),
            external ? h(ExternalLink, { class: 'size-3 shrink-0 text-muted-foreground' }) : null,
          ],
        )
      : null

    return wrapCellContent(original, (rawStr || null) as TValue, coreNode, options)
  })
}

export interface IconColumnOptions<
  TData extends object,
  TValue = unknown,
> extends CommonColumnOptions<TData, TValue> {
  /** Built-in CheckCircle2 / XCircle mapping for boolean flags */
  boolean?: boolean
  icon?: Component
  resolveIcon?: (value: TValue, row: TData) => Component | undefined
  color?: string | ((value: TValue, row: TData) => string | undefined)
  label?: (value: TValue, row: TData) => string | undefined
}

export function iconColumn<TData extends object, TValue = unknown>(
  options: IconColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(
    { ...options, align: options.align ?? 'center' },
    ({ getValue, row }) => {
      const raw = getValue()
      const original = row.original
      const truthy = Boolean(raw)

      const IconComp =
        options.resolveIcon?.(raw, original) ??
        options.icon ??
        (options.boolean ? (truthy ? CheckCircle2 : XCircle) : undefined)

      const colorClass =
        typeof options.color === 'function'
          ? options.color(raw, original)
          : (options.color ??
            (options.boolean
              ? truthy
                ? 'text-primary'
                : 'text-muted-foreground'
              : 'text-foreground'))

      const srLabel = options.label?.(raw, original)

      const coreNode = IconComp
        ? h('span', { class: 'inline-flex items-center gap-1.5' }, [
            h(IconComp, {
              class: cn('size-4 shrink-0', colorClass),
              'aria-hidden': srLabel ? 'true' : undefined,
            }),
            srLabel ? h('span', { class: 'text-xs' }, srLabel) : null,
          ])
        : h('span', { class: 'text-muted-foreground' }, options.placeholder ?? '—')

      return wrapCellContent(original, raw, coreNode, {
        ...options,
        align: options.align ?? 'center',
      })
    },
  )
}

export interface ImageColumnOptions<
  TData extends object,
  TValue = CellImageInput | readonly CellImageInput[] | null,
> extends CommonColumnOptions<TData, TValue> {
  alt?: string | ((row: TData) => string)
  fallback?: string | ((row: TData) => string)
  shape?: ImageColumnShape
  aspect?: ImageColumnAspect
  thumbSize?: ImageColumnSize
  layout?: ImageColumnLayout
  preview?: boolean
  circular?: boolean
  stacked?: boolean
  ring?: boolean
  avatarSize?: ImageColumnSize
  limit?: number
}

function toImageItem(
  entry: CellImageInput | null | undefined,
  fallbackAlt: string,
): CellImageItem | null {
  if (!entry) return null
  if (typeof entry === 'string') {
    const src = entry.trim()
    return src ? { src, alt: fallbackAlt } : null
  }
  const src = (entry.src ?? entry.url ?? '').trim()
  if (!src) return null
  return { src, alt: entry.alt?.trim() || fallbackAlt }
}

function normalizeImageItems(raw: unknown, fallbackAlt: string): CellImageItem[] {
  const entries: (CellImageInput | null | undefined)[] = Array.isArray(raw)
    ? raw
    : raw != null
      ? [raw as CellImageInput]
      : []

  const items: CellImageItem[] = []
  for (const entry of entries) {
    const item = toImageItem(entry, fallbackAlt)
    if (item) items.push(item)
  }
  return items
}

export function imageColumn<
  TData extends object,
  TValue = CellImageInput | readonly CellImageInput[] | null,
>(options: ImageColumnOptions<TData, TValue>) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const isMultiple = Array.isArray(raw)
    const defaultAlt =
      typeof options.alt === 'function' ? options.alt(original) : (options.alt ?? '')
    const fallbackText =
      typeof options.fallback === 'function' ? options.fallback(original) : (options.fallback ?? '')
    const items = normalizeImageItems(raw, defaultAlt)

    const resolvedLayout: ImageColumnLayout =
      options.layout ?? (options.stacked === false ? 'strip' : 'stacked')
    const resolvedShape: ImageColumnShape =
      options.shape ??
      (options.circular === true
        ? 'circle'
        : options.circular === false
          ? 'rounded'
          : isMultiple && resolvedLayout === 'stacked'
            ? 'circle'
            : 'rounded')
    const resolvedSize: ImageColumnSize =
      options.thumbSize ?? options.avatarSize ?? (isMultiple ? 'sm' : 'default')

    const coreNode = h(CellImageGallery, {
      items,
      multiple: isMultiple,
      shape: resolvedShape,
      aspect: options.aspect ?? 'square',
      size: resolvedSize,
      layout: resolvedLayout,
      limit: options.limit ?? 3,
      ring: options.ring ?? false,
      fallback: fallbackText,
      preview: options.preview ?? true,
      columnTitle: resolveHeaderText(options.header),
    })

    const hasRenderableFallback = Boolean(fallbackText)
    const normalizedRaw = (
      items.length > 0 ? items[0]!.src : hasRenderableFallback ? fallbackText : null
    ) as TValue

    return wrapCellContent(original, normalizedRaw, coreNode, options)
  })
}

export interface ColorColumnOptions<
  TData extends object,
  TValue = unknown,
> extends CommonColumnOptions<TData, TValue> {
  showLabel?: boolean
}

export function colorColumn<TData extends object, TValue = unknown>(
  options: ColorColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const colorValue = raw == null ? '' : String(raw).trim()
    const showLabel = options.showLabel ?? true

    const coreNode = colorValue
      ? h('span', { class: 'inline-flex items-center gap-2' }, [
          h('span', {
            class: 'size-5 shrink-0 rounded-md border border-border shadow-xs',
            style: { backgroundColor: colorValue },
            'aria-hidden': 'true',
          }),
          showLabel ? h('span', { class: 'font-mono text-xs' }, colorValue) : null,
        ])
      : null

    return wrapCellContent(original, (colorValue || null) as TValue, coreNode, options)
  })
}
