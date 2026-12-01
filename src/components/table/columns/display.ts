import type { Component, VNodeChild } from 'vue'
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
import type { DeepKeyOf } from '@/lib/path'
import { cn } from 'cn'
import { BaseColumn } from './base-column'
import {
  renderCellShell,
  resolveIconComponent,
  resolveRowOption,
  resolveText,
  type TextOrFn,
} from './cell-render'

export interface TextColumnBadgeOptions<TData, TValue> {
  variant?: BadgeVariants['variant'] | ((value: TValue, row: TData) => BadgeVariants['variant'])
  label?: (value: TValue, row: TData) => string
}

export type StatusColumnEntry = StatusBadgeEntry

export class TextColumn<
  TData extends object = Record<string, unknown>,
  TValue = unknown,
> extends BaseColumn<TData, TValue> {
  private formatFn?: (value: TValue, row: TData) => string
  private badgeOpt?: boolean | TextColumnBadgeOptions<TData, TValue>
  private iconComp?: Component
  private iconResolver?: (value: TValue, row: TData) => Component | undefined
  private iconPos: 'before' | 'after' = 'before'
  private charLimit?: number
  private tagLimit = 3
  private isMono = false
  private isNumeric = false
  private customCellClass?: string | ((value: TValue, row: TData) => string)

  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    key: DeepKeyOf<TData>,
  ): TextColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): TextColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): TextColumn<TData, TValue> {
    return new TextColumn<TData, TValue>(keyOrId, accessorFn)
  }

  format(formatter: (value: TValue, row: TData) => string): this {
    this.formatFn = formatter
    return this
  }

  badge(option: boolean | TextColumnBadgeOptions<TData, TValue> = true): this {
    this.badgeOpt = option
    return this
  }

  icon(icon: Component): this {
    this.iconComp = icon
    return this
  }

  resolveIcon(resolver: (value: TValue, row: TData) => Component | undefined): this {
    this.iconResolver = resolver
    return this
  }

  iconPosition(position: 'before' | 'after'): this {
    this.iconPos = position
    return this
  }

  limit(maxLength: number): this {
    this.charLimit = maxLength
    return this
  }

  /** Collapse multi-tag arrays to at most N pills + HoverCard "+M" badge */
  limitList(maxItems: number): this {
    this.tagLimit = maxItems
    return this
  }

  mono(enabled = true): this {
    this.isMono = enabled
    return this
  }

  numeric(enabled = true): this {
    this.isNumeric = enabled
    return this
  }

  cellClass(className: string | ((value: TValue, row: TData) => string)): this {
    this.customCellClass = className
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    if (Array.isArray(value)) {
      const presented = presentTextValue(value, { tagLimit: this.tagLimit })
      return renderCellShell(
        row,
        (!presented.isEmpty ? value : null) as TValue,
        presented.node,
        this.getShellOptions(),
      )
    }

    const formatted = this.formatFn ? this.formatFn(value, row) : value == null ? '' : String(value)
    const IconComp = resolveIconComponent(this.iconComp, this.iconResolver, value, row)
    const extraClass = resolveRowOption(this.customCellClass, value, row)

    const badgeOpt = this.badgeOpt
      ? typeof this.badgeOpt === 'object'
        ? {
            variant: resolveRowOption(this.badgeOpt.variant, value, row),
            label: this.badgeOpt.label?.(value, row),
          }
        : true
      : false

    const presented = presentTextValue(value, {
      formattedText: formatted,
      charLimit: this.charLimit,
      tagLimit: this.tagLimit,
      badge: badgeOpt,
      icon: IconComp,
      iconPosition: this.iconPos,
      mono: this.isMono,
      numeric: this.isNumeric,
      extraClass: cn(!this.badgeOpt && this.shouldTruncate && 'truncate', extraClass) || undefined,
    })

    return renderCellShell(
      row,
      value,
      presented.node,
      this.getShellOptions(),
      presented.autoTooltip,
    )
  }
}

export class StatusColumn<
  TData extends object = Record<string, unknown>,
  TValue extends string = string,
> extends BaseColumn<TData, TValue> {
  private statusMap:
    | Partial<Record<TValue, StatusColumnEntry>>
    | ((row: TData) => Partial<Record<TValue, StatusColumnEntry>>) = {}
  private fallbackLabelOpt?: string | ((value: TValue, row: TData) => string)

  static make<TData extends object = Record<string, unknown>, TValue extends string = string>(
    key: DeepKeyOf<TData>,
  ): StatusColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue extends string = string>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): StatusColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue extends string = string>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): StatusColumn<TData, TValue> {
    return new StatusColumn<TData, TValue>(keyOrId, accessorFn)
  }

  options(
    map:
      | Partial<Record<TValue, StatusColumnEntry>>
      | ((row: TData) => Partial<Record<TValue, StatusColumnEntry>>),
  ): this {
    this.statusMap = map
    return this
  }

  fallbackLabel(label: string | ((value: TValue, row: TData) => string)): this {
    this.fallbackLabelOpt = label
    return this
  }

  protected override getExportFormatter() {
    if (this.exportValueFn) return this.exportValueFn
    return (row: TData) => {
      const value = this.resolveRawValue(row)
      if (value === null || value === undefined || value === '') return ''
      const map = typeof this.statusMap === 'function' ? this.statusMap(row) : this.statusMap
      const entry = map[value]
      if (entry) return resolveText(entry.label)
      return resolveRowOption(this.fallbackLabelOpt, value, row) ?? String(value)
    }
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const map = typeof this.statusMap === 'function' ? this.statusMap(row) : this.statusMap
    const entry = value != null ? map[value] : undefined
    const presented = presentStatusValue(value, {
      entry,
      fallbackLabel: resolveRowOption(this.fallbackLabelOpt, value, row),
    })

    return renderCellShell(
      row,
      value,
      presented.node,
      this.getShellOptions({ statusDot: this.statusDotOpt ?? presented.statusDot }),
    )
  }
}

export class BooleanColumn<
  TData extends object = Record<string, unknown>,
  TValue = boolean,
> extends BaseColumn<TData, TValue> {
  private displayVariant: 'badge' | 'icon' | 'text' = 'badge'
  private trueLabelOpt?: TextOrFn
  private falseLabelOpt?: TextOrFn
  private trueIconComp?: Component
  private falseIconComp?: Component
  private trueBadge: BadgeVariants['variant'] = 'secondary'
  private falseBadge: BadgeVariants['variant'] = 'outline'

  constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    super(keyOrId, accessorFn)
    this.cellAlign = 'center'
  }

  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    key: DeepKeyOf<TData>,
  ): BooleanColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): BooleanColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): BooleanColumn<TData, TValue> {
    return new BooleanColumn<TData, TValue>(keyOrId, accessorFn)
  }

  variant(mode: 'badge' | 'icon' | 'text'): this {
    this.displayVariant = mode
    return this
  }

  trueLabel(label: TextOrFn): this {
    this.trueLabelOpt = label
    return this
  }

  falseLabel(label: TextOrFn): this {
    this.falseLabelOpt = label
    return this
  }

  trueIcon(icon: Component): this {
    this.trueIconComp = icon
    return this
  }

  falseIcon(icon: Component): this {
    this.falseIconComp = icon
    return this
  }

  trueBadgeVariant(variant: BadgeVariants['variant']): this {
    this.trueBadge = variant
    return this
  }

  falseBadgeVariant(variant: BadgeVariants['variant']): this {
    this.falseBadge = variant
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const presented = presentBooleanValue(value, {
      variant: this.displayVariant,
      trueLabel: this.trueLabelOpt ? resolveText(this.trueLabelOpt) : undefined,
      falseLabel: this.falseLabelOpt ? resolveText(this.falseLabelOpt) : undefined,
      trueIcon: this.trueIconComp,
      falseIcon: this.falseIconComp,
      trueBadge: this.trueBadge,
      falseBadge: this.falseBadge,
      hasExplicitTooltip: Boolean(this.tooltipOpt),
    })

    return renderCellShell(
      row,
      value,
      presented.node,
      this.getShellOptions(),
      presented.autoTooltip,
    )
  }
}

export class LinkColumn<
  TData extends object = Record<string, unknown>,
  TValue = string | null,
> extends BaseColumn<TData, TValue> {
  private linkKind: 'url' | 'email' | 'phone' = 'url'
  private hrefResolver?: (value: TValue, row: TData) => string | undefined
  private linkLabelResolver?: (value: TValue, row: TData) => string
  private openExternal?: boolean
  private shouldStripProtocol = false

  static make<TData extends object = Record<string, unknown>, TValue = string | null>(
    key: DeepKeyOf<TData>,
  ): LinkColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string | null>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): LinkColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string | null>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): LinkColumn<TData, TValue> {
    return new LinkColumn<TData, TValue>(keyOrId, accessorFn)
  }

  kind(type: 'url' | 'email' | 'phone'): this {
    this.linkKind = type
    return this
  }

  href(resolver: (value: TValue, row: TData) => string | undefined): this {
    this.hrefResolver = resolver
    return this
  }

  linkLabel(resolver: (value: TValue, row: TData) => string): this {
    this.linkLabelResolver = resolver
    return this
  }

  external(enabled = true): this {
    this.openExternal = enabled
    return this
  }

  stripProtocol(enabled = true): this {
    this.shouldStripProtocol = enabled
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const rawStr = value == null ? '' : String(value).trim()
    const presented = presentLinkValue(value, {
      kind: this.linkKind,
      href: this.hrefResolver?.(value, row),
      label: this.linkLabelResolver?.(value, row),
      external: this.openExternal,
      stripProtocol: this.shouldStripProtocol,
    })

    return renderCellShell(row, (rawStr || null) as TValue, presented.node, this.getShellOptions())
  }
}

export class IconColumn<
  TData extends object = Record<string, unknown>,
  TValue = unknown,
> extends BaseColumn<TData, TValue> {
  private isBoolean = false
  private iconComp?: Component
  private iconResolver?: (value: TValue, row: TData) => Component | undefined
  private colorOpt?: string | ((value: TValue, row: TData) => string | undefined)
  private textLabelResolver?: (value: TValue, row: TData) => string | undefined

  constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    super(keyOrId, accessorFn)
    this.cellAlign = 'center'
  }

  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    key: DeepKeyOf<TData>,
  ): IconColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): IconColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): IconColumn<TData, TValue> {
    return new IconColumn<TData, TValue>(keyOrId, accessorFn)
  }

  boolean(enabled = true): this {
    this.isBoolean = enabled
    return this
  }

  icon(icon: Component): this {
    this.iconComp = icon
    return this
  }

  resolveIcon(resolver: (value: TValue, row: TData) => Component | undefined): this {
    this.iconResolver = resolver
    return this
  }

  color(className: string | ((value: TValue, row: TData) => string | undefined)): this {
    this.colorOpt = className
    return this
  }

  valueLabel(resolver: (value: TValue, row: TData) => string | undefined): this {
    this.textLabelResolver = resolver
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const presented = presentIconValue(value, {
      boolean: this.isBoolean,
      icon: this.iconResolver?.(value, row) ?? this.iconComp,
      colorClass: resolveRowOption(this.colorOpt, value, row),
      valueLabel: this.textLabelResolver?.(value, row),
      placeholder: this.placeholderText,
      colorScheme: 'table',
    })

    return renderCellShell(row, value, presented.node, this.getShellOptions())
  }
}

export class ImageColumn<
  TData extends object = Record<string, unknown>,
  TValue = DisplayImageInput | readonly DisplayImageInput[] | null,
> extends BaseColumn<TData, TValue> {
  private altOpt?: string | ((row: TData) => string)
  private fallbackOpt?: string | ((row: TData) => string)
  private shapeOpt?: ImageDisplayShape
  private aspectOpt: ImageDisplayAspect = 'square'
  private thumbSizeOpt?: ImageDisplaySize
  private layoutOpt?: ImageDisplayLayout
  private previewEnabled = true
  private isCircular?: boolean
  private isStacked?: boolean
  private hasRing = false
  private galleryLimit = 3

  static make<
    TData extends object = Record<string, unknown>,
    TValue = DisplayImageInput | readonly DisplayImageInput[] | null,
  >(key: DeepKeyOf<TData>): ImageColumn<TData, TValue>
  static make<
    TData extends object = Record<string, unknown>,
    TValue = DisplayImageInput | readonly DisplayImageInput[] | null,
  >(id: string, accessorFn: (row: TData) => TValue): ImageColumn<TData, TValue>
  static make<
    TData extends object = Record<string, unknown>,
    TValue = DisplayImageInput | readonly DisplayImageInput[] | null,
  >(keyOrId: string, accessorFn?: (row: TData) => TValue): ImageColumn<TData, TValue> {
    return new ImageColumn<TData, TValue>(keyOrId, accessorFn)
  }

  alt(value: string | ((row: TData) => string)): this {
    this.altOpt = value
    return this
  }

  fallback(value: string | ((row: TData) => string)): this {
    this.fallbackOpt = value
    return this
  }

  shape(value: ImageDisplayShape): this {
    this.shapeOpt = value
    return this
  }

  aspect(value: ImageDisplayAspect): this {
    this.aspectOpt = value
    return this
  }

  thumbSize(value: ImageDisplaySize): this {
    this.thumbSizeOpt = value
    return this
  }

  layout(value: ImageDisplayLayout): this {
    this.layoutOpt = value
    return this
  }

  preview(enabled = true): this {
    this.previewEnabled = enabled
    return this
  }

  circular(enabled = true): this {
    this.isCircular = enabled
    return this
  }

  stacked(enabled = true): this {
    this.isStacked = enabled
    return this
  }

  ring(enabled = true): this {
    this.hasRing = enabled
    return this
  }

  limit(maxItems: number): this {
    this.galleryLimit = maxItems
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const defaultAlt = typeof this.altOpt === 'function' ? this.altOpt(row) : (this.altOpt ?? '')
    const fallbackText =
      typeof this.fallbackOpt === 'function' ? this.fallbackOpt(row) : (this.fallbackOpt ?? '')
    const presented = presentImageValue(value, {
      alt: defaultAlt,
      fallback: fallbackText,
      shape: this.shapeOpt,
      aspect: this.aspectOpt,
      thumbSize: this.thumbSizeOpt,
      layout: this.layoutOpt,
      preview: this.previewEnabled,
      circular: this.isCircular,
      stacked: this.isStacked,
      ring: this.hasRing,
      limit: this.galleryLimit,
      title: resolveText(this.headerText),
    })

    const normalizedRaw = (
      !presented.isEmpty ? (presented.copyValue ?? fallbackText) : null
    ) as TValue
    return renderCellShell(row, normalizedRaw, presented.node, this.getShellOptions())
  }
}

export class ColorColumn<
  TData extends object = Record<string, unknown>,
  TValue = unknown,
> extends BaseColumn<TData, TValue> {
  private showLabelFlag = true

  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    key: DeepKeyOf<TData>,
  ): ColorColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): ColorColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = unknown>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): ColorColumn<TData, TValue> {
    return new ColorColumn<TData, TValue>(keyOrId, accessorFn)
  }

  showLabel(enabled = true): this {
    this.showLabelFlag = enabled
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const presented = presentColorValue(value, { showLabel: this.showLabelFlag })
    return renderCellShell(
      row,
      (presented.isEmpty ? null : presented.copyValue) as TValue,
      presented.node,
      this.getShellOptions(),
    )
  }
}
