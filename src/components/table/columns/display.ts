import { h, type Component, type VNodeChild } from 'vue'
import { CheckCircle2, XCircle } from '@lucide/vue'
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from '@/components/ui/avatar'
import { Badge, type BadgeVariants } from '@/components/ui/badge'
import { cn } from 'cn'
import {
  createAccessorColumn,
  resolveIconComponent,
  wrapCellContent,
  type CommonColumnOptions,
} from './cell-wrapper'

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
  /** Collapse multi-tag arrays to at most N pills + "+M" badge */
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
      const items = raw.map(String).filter(Boolean)
      const listLimit = options.limitList ?? 3
      const visible = items.slice(0, listLimit)
      const overflow = Math.max(items.length - visible.length, 0)
      const coreListNode = h('div', { class: 'flex flex-wrap items-center gap-1' }, [
        ...visible.map((item) => h(Badge, { variant: 'secondary' }, () => item)),
        overflow > 0 ? h(Badge, { variant: 'outline' }, () => `+${overflow}`) : null,
      ])
      return wrapCellContent(
        original,
        (items.length > 0 ? raw : null) as TValue,
        coreListNode,
        options,
        overflow > 0 ? items.join(', ') : undefined,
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
    { align: options.align ?? 'center', ...options },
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
                ? 'text-emerald-600 dark:text-emerald-400'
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
        align: options.align ?? 'center',
        ...options,
      })
    },
  )
}

export interface ImageColumnOptions<
  TData extends object,
  TValue = unknown,
> extends CommonColumnOptions<TData, TValue> {
  alt?: string | ((row: TData) => string)
  fallback?: string | ((row: TData) => string)
  circular?: boolean
  stacked?: boolean
  ring?: boolean
  avatarSize?: 'sm' | 'default' | 'lg'
  limit?: number
}

function renderSingleAvatar<TData extends object>(
  src: string,
  original: TData,
  options: Pick<
    ImageColumnOptions<TData, unknown>,
    'alt' | 'fallback' | 'circular' | 'ring' | 'avatarSize'
  >,
): VNodeChild {
  const altText = typeof options.alt === 'function' ? options.alt(original) : (options.alt ?? '')
  const fallbackText =
    typeof options.fallback === 'function' ? options.fallback(original) : (options.fallback ?? '')
  return h(
    Avatar,
    {
      size: options.avatarSize ?? 'default',
      class: cn(
        !options.circular && 'rounded-md after:rounded-md',
        options.ring && 'ring-2 ring-background',
      ),
    },
    () => [
      src
        ? h(AvatarImage, { src, alt: altText, class: !options.circular ? 'rounded-md' : undefined })
        : null,
      h(
        AvatarFallback,
        { class: !options.circular ? 'rounded-md' : undefined },
        () => fallbackText,
      ),
    ],
  )
}

export function imageColumn<TData extends object, TValue = unknown>(
  options: ImageColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original

    if (Array.isArray(raw)) {
      const urls = raw.map(String).filter(Boolean)
      const limit = options.limit ?? 3
      const visibleUrls = urls.slice(0, limit)
      const overflow = Math.max(urls.length - visibleUrls.length, 0)
      const avatarNodes = visibleUrls.map((url) =>
        renderSingleAvatar(url, original, {
          alt: options.alt,
          fallback: options.fallback,
          circular: options.circular ?? true,
          ring: true,
          avatarSize: options.avatarSize ?? 'sm',
        }),
      )

      const children = [
        ...avatarNodes,
        overflow > 0 ? h(AvatarGroupCount, null, () => `+${overflow}`) : null,
      ]

      const groupNode =
        options.stacked === false
          ? h('div', { class: 'flex items-center gap-1' }, children)
          : h(AvatarGroup, null, () => children)

      return wrapCellContent(
        original,
        (urls.length > 0 ? urls[0] : null) as TValue,
        groupNode,
        options,
      )
    }

    const src = raw == null ? '' : String(raw)
    const coreNode = renderSingleAvatar(src, original, options)
    return wrapCellContent(original, (src || null) as TValue, coreNode, options)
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
