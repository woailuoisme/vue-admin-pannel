import type { Component } from 'vue'
import {
  presentBooleanValue,
  presentColorValue,
  presentIconValue,
  presentImageValue,
  presentLinkValue,
  presentStatusValue,
  presentTextValue,
  type DisplayImageInput,
  type ImageDisplayAspect,
  type ImageDisplayLayout,
  type ImageDisplayShape,
  type ImageDisplaySize,
  type StatusBadgeEntry,
} from '@/components/display'
import type { BadgeVariants } from '@/components/ui/badge'
import { resolveLabel } from '@/lib/reactive'
import { cn } from 'cn'
import type { TableColumnDef } from '../types'
import { renderCellShell, resolveRowOption, type TextOrFn } from './cell-render'
import { createColumnDef, type BaseColumnOptions } from './column-factory'

export interface TextColumnBadgeOptions<TData, TValue> {
  variant?: BadgeVariants['variant'] | ((value: TValue, row: TData) => BadgeVariants['variant'])
  label?: (value: TValue, row: TData) => string
}

export type StatusColumnEntry = StatusBadgeEntry

export interface TextColumnOptions<TData extends object, TValue = unknown> extends BaseColumnOptions<TData, TValue> {
  format?: (value: TValue, row: TData) => string
  badge?: boolean | TextColumnBadgeOptions<TData, TValue>
  icon?: Component
  resolveIcon?: (value: TValue, row: TData) => Component | undefined
  iconPosition?: 'before' | 'after'
  limit?: number
  limitList?: number
  mono?: boolean
  numeric?: boolean
  cellClass?: string | ((value: TValue, row: TData) => string)
}

export function textColumn<TData extends object = Record<string, unknown>, TValue = unknown>(
  keyOrId: string,
  options: TextColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const formatted = options.format
        ? options.format(value, row)
        : Array.isArray(value)
          ? undefined
          : value == null
            ? ''
            : String(value)
      const IconComp = options.resolveIcon ? options.resolveIcon(value, row) : options.icon
      const extraClass = resolveRowOption(options.cellClass, value, row)

      const badgeOpt = options.badge
        ? typeof options.badge === 'object'
          ? {
              variant: resolveRowOption(options.badge.variant, value, row),
              label: options.badge.label?.(value, row),
            }
          : true
        : false

      const presented = presentTextValue(value, {
        formattedText: formatted,
        charLimit: options.limit,
        tagLimit: options.limitList ?? 3,
        badge: badgeOpt,
        icon: IconComp,
        iconPosition: options.iconPosition ?? 'before',
        mono: options.mono,
        numeric: options.numeric,
        extraClass: cn(!options.badge && options.truncate && 'truncate', extraClass) || undefined,
      })

      return renderCellShell(
        row,
        value,
        presented.node,
        shellOptions,
        presented.autoTooltip,
        presented.isEmpty,
        presented.copyValue,
      )
    },
  })
}

export interface StatusColumnOptions<TData extends object, TValue extends string = string> extends BaseColumnOptions<
  TData,
  TValue
> {
  options: Partial<Record<TValue, StatusColumnEntry>> | ((row: TData) => Partial<Record<TValue, StatusColumnEntry>>)
  fallbackLabel?: string | ((value: TValue, row: TData) => string)
}

export function statusColumn<TData extends object = Record<string, unknown>, TValue extends string = string>(
  keyOrId: string,
  options: StatusColumnOptions<TData, TValue>,
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const map = typeof options.options === 'function' ? options.options(row) : options.options
      const entry = value != null ? map[value] : undefined
      const presented = presentStatusValue(value, {
        entry,
        fallbackLabel: resolveRowOption(options.fallbackLabel, value, row),
      })

      return renderCellShell(
        row,
        value,
        presented.node,
        { ...shellOptions, statusDot: options.statusDot ?? presented.statusDot },
        undefined,
        presented.isEmpty,
      )
    },
  })
}

export interface BooleanColumnOptions<TData extends object, TValue = boolean> extends BaseColumnOptions<TData, TValue> {
  variant?: 'badge' | 'icon' | 'text'
  trueLabel?: TextOrFn
  falseLabel?: TextOrFn
  trueIcon?: Component
  falseIcon?: Component
  trueBadgeVariant?: BadgeVariants['variant']
  falseBadgeVariant?: BadgeVariants['variant']
}

export function booleanColumn<TData extends object = Record<string, unknown>, TValue = boolean>(
  keyOrId: string,
  options: BooleanColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    defaultAlign: 'center',
    renderCell: ({ row, value, shellOptions }) => {
      const presented = presentBooleanValue(value, {
        variant: options.variant ?? 'badge',
        trueLabel: options.trueLabel ? resolveLabel(options.trueLabel) : undefined,
        falseLabel: options.falseLabel ? resolveLabel(options.falseLabel) : undefined,
        trueIcon: options.trueIcon,
        falseIcon: options.falseIcon,
        trueBadge: options.trueBadgeVariant ?? 'secondary',
        falseBadge: options.falseBadgeVariant ?? 'outline',
        hasExplicitTooltip: Boolean(options.tooltip),
      })

      return renderCellShell(row, value, presented.node, shellOptions, presented.autoTooltip, presented.isEmpty)
    },
  })
}

export interface LinkColumnOptions<TData extends object, TValue = string | null> extends BaseColumnOptions<
  TData,
  TValue
> {
  kind?: 'url' | 'email' | 'phone'
  href?: (value: TValue, row: TData) => string | undefined
  linkLabel?: (value: TValue, row: TData) => string
  external?: boolean
  stripProtocol?: boolean
}

export function linkColumn<TData extends object = Record<string, unknown>, TValue = string | null>(
  keyOrId: string,
  options: LinkColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const rawStr = value == null ? '' : String(value).trim()
      const presented = presentLinkValue(value, {
        kind: options.kind ?? 'url',
        href: options.href?.(value, row),
        label: options.linkLabel?.(value, row),
        external: options.external,
        stripProtocol: options.stripProtocol,
      })

      return renderCellShell(
        row,
        value,
        presented.node,
        shellOptions,
        undefined,
        presented.isEmpty,
        rawStr || undefined,
      )
    },
  })
}

export interface IconColumnOptions<TData extends object, TValue = unknown> extends BaseColumnOptions<TData, TValue> {
  boolean?: boolean
  icon?: Component
  resolveIcon?: (value: TValue, row: TData) => Component | undefined
  color?: string | ((value: TValue, row: TData) => string | undefined)
  valueLabel?: (value: TValue, row: TData) => string | undefined
}

export function iconColumn<TData extends object = Record<string, unknown>, TValue = unknown>(
  keyOrId: string,
  options: IconColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    defaultAlign: 'center',
    renderCell: ({ row, value, shellOptions }) => {
      const presented = presentIconValue(value, {
        boolean: options.boolean,
        icon: options.resolveIcon?.(value, row) ?? options.icon,
        colorClass: resolveRowOption(options.color, value, row),
        valueLabel: options.valueLabel?.(value, row),
        placeholder: options.placeholder !== undefined ? resolveLabel(options.placeholder) : undefined,
      })

      return renderCellShell(row, value, presented.node, shellOptions, undefined, presented.isEmpty)
    },
  })
}

export interface ImageColumnOptions<
  TData extends object,
  TValue = DisplayImageInput | readonly DisplayImageInput[] | null,
> extends BaseColumnOptions<TData, TValue> {
  alt?: string | ((row: TData) => string)
  fallback?: string | ((row: TData) => string)
  shape?: ImageDisplayShape
  aspect?: ImageDisplayAspect
  thumbSize?: ImageDisplaySize
  layout?: ImageDisplayLayout
  preview?: boolean
  circular?: boolean
  stacked?: boolean
  ring?: boolean
  limit?: number
}

export function imageColumn<
  TData extends object = Record<string, unknown>,
  TValue = DisplayImageInput | readonly DisplayImageInput[] | null,
>(keyOrId: string, options: ImageColumnOptions<TData, TValue> = {}): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const defaultAlt = typeof options.alt === 'function' ? options.alt(row) : (options.alt ?? '')
      const fallbackText = typeof options.fallback === 'function' ? options.fallback(row) : (options.fallback ?? '')
      const presented = presentImageValue(value, {
        alt: defaultAlt,
        fallback: fallbackText,
        shape: options.shape,
        aspect: options.aspect ?? 'square',
        thumbSize: options.thumbSize,
        layout: options.layout,
        preview: options.preview ?? true,
        circular: options.circular,
        stacked: options.stacked,
        ring: options.ring,
        limit: options.limit ?? 3,
        title: resolveLabel(options.label),
      })

      return renderCellShell(
        row,
        value,
        presented.node,
        shellOptions,
        undefined,
        presented.isEmpty,
        !presented.isEmpty ? (presented.copyValue ?? fallbackText) : undefined,
      )
    },
  })
}

export interface ColorColumnOptions<TData extends object, TValue = unknown> extends BaseColumnOptions<TData, TValue> {
  showLabel?: boolean
}

export function colorColumn<TData extends object = Record<string, unknown>, TValue = unknown>(
  keyOrId: string,
  options: ColorColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, shellOptions }) => {
      const presented = presentColorValue(value, { showLabel: options.showLabel ?? true })
      return renderCellShell(
        row,
        value,
        presented.node,
        shellOptions,
        undefined,
        presented.isEmpty,
        presented.copyValue,
      )
    },
  })
}
