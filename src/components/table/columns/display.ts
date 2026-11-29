import { h, type Component, type VNodeChild } from 'vue'
import { CheckCircle2, ExternalLink, Mail, Phone, XCircle } from '@lucide/vue'
import { compact } from 'es-toolkit/array'
import {
  ColorSwatch,
  ImageGallery,
  normalizeDisplayImages,
  TagList,
  type DisplayImageInput,
  type ImageDisplayAspect,
  type ImageDisplayLayout,
  type ImageDisplayShape,
  type ImageDisplaySize,
  type StatusDotTone,
} from '@/components/display'
import { Badge, type BadgeVariants } from '@/components/ui/badge'
import { i18n } from '@/locales'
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

export interface StatusColumnEntry {
  label: TextOrFn
  variant?: BadgeVariants['variant']
  dot?: StatusDotTone
  icon?: Component
}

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
      const items = compact(value.map(String))
      const coreList = h(TagList, { items, limit: this.tagLimit })
      return renderCellShell(
        row,
        (items.length > 0 ? value : null) as TValue,
        coreList,
        this.getShellOptions(),
      )
    }

    const formatted = this.formatFn ? this.formatFn(value, row) : value == null ? '' : String(value)

    const isTruncated =
      typeof this.charLimit === 'number' && this.charLimit > 0 && formatted.length > this.charLimit
    const displayText = isTruncated ? `${formatted.slice(0, this.charLimit)}…` : formatted
    const IconComp = resolveIconComponent(this.iconComp, this.iconResolver, value, row)
    const extraClass = resolveRowOption(this.customCellClass, value, row)

    let coreNode: VNodeChild
    if (this.badgeOpt) {
      const badgeCfg = typeof this.badgeOpt === 'object' ? this.badgeOpt : undefined
      const variant = resolveRowOption(badgeCfg?.variant, value, row) ?? 'secondary'
      const badgeText = badgeCfg?.label ? badgeCfg.label(value, row) : displayText
      coreNode = h(Badge, { variant, class: extraClass }, () => [
        IconComp && this.iconPos === 'before' ? h(IconComp, { 'data-icon': 'inline-start' }) : null,
        badgeText,
        IconComp && this.iconPos === 'after' ? h(IconComp, { 'data-icon': 'inline-end' }) : null,
      ])
    } else {
      const textSpan = h(
        'span',
        {
          class: cn(
            this.isMono && 'font-mono text-xs',
            this.isNumeric && 'tabular-nums',
            this.shouldTruncate && 'truncate',
            extraClass,
          ),
        },
        displayText,
      )
      coreNode = IconComp
        ? h(
            'span',
            { class: 'inline-flex items-center gap-1.5' },
            this.iconPos === 'after'
              ? [textSpan, h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' })]
              : [h(IconComp, { class: 'size-3.5 shrink-0 text-muted-foreground' }), textSpan],
          )
        : textSpan
    }

    return renderCellShell(
      row,
      value,
      coreNode,
      this.getShellOptions(),
      isTruncated ? formatted : undefined,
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

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const map = typeof this.statusMap === 'function' ? this.statusMap(row) : this.statusMap
    const entry = value != null ? map[value] : undefined
    const labelText = entry
      ? resolveText(entry.label)
      : (resolveRowOption(this.fallbackLabelOpt, value, row) ?? String(value ?? ''))

    const coreNode = h(Badge, { variant: entry?.variant ?? 'secondary' }, () => [
      entry?.icon ? h(entry.icon, { 'data-icon': 'inline-start' }) : null,
      labelText,
    ])

    return renderCellShell(
      row,
      value,
      coreNode,
      this.getShellOptions({ statusDot: this.statusDotOpt ?? entry?.dot }),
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
    const truthy = Boolean(value)
    const labelText = truthy
      ? this.trueLabelOpt
        ? resolveText(this.trueLabelOpt)
        : i18n.global.t('table.ternary.yes')
      : this.falseLabelOpt
        ? resolveText(this.falseLabelOpt)
        : i18n.global.t('table.ternary.no')

    const IconComp = truthy ? (this.trueIconComp ?? CheckCircle2) : (this.falseIconComp ?? XCircle)

    let coreNode: VNodeChild
    if (this.displayVariant === 'icon') {
      coreNode = h('span', { class: 'inline-flex items-center gap-1.5' }, [
        h(IconComp, {
          class: cn('size-4 shrink-0', truthy ? 'text-primary' : 'text-muted-foreground'),
          'aria-hidden': 'true',
        }),
        h('span', { class: 'sr-only' }, labelText),
      ])
    } else if (this.displayVariant === 'text') {
      coreNode = h(
        'span',
        {
          class: cn('text-sm', truthy ? 'font-medium text-foreground' : 'text-muted-foreground'),
        },
        labelText,
      )
    } else {
      coreNode = h(Badge, { variant: truthy ? this.trueBadge : this.falseBadge }, () => [
        h(IconComp, { 'data-icon': 'inline-start' }),
        labelText,
      ])
    }

    return renderCellShell(
      row,
      value,
      coreNode,
      this.getShellOptions(),
      this.displayVariant === 'icon' && !this.tooltipOpt ? labelText : undefined,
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
    const external = this.openExternal ?? this.linkKind === 'url'

    let targetHref = this.hrefResolver ? this.hrefResolver(value, row) : rawStr
    if (targetHref) {
      if (this.linkKind === 'email' && !targetHref.startsWith('mailto:')) {
        targetHref = `mailto:${targetHref}`
      } else if (this.linkKind === 'phone' && !targetHref.startsWith('tel:')) {
        targetHref = `tel:${targetHref}`
      } else if (this.linkKind === 'url' && !/^(https?:\/\/|\/|mailto:|tel:)/i.test(targetHref)) {
        targetHref = `https://${targetHref}`
      }
    }

    let displayText = this.linkLabelResolver ? this.linkLabelResolver(value, row) : rawStr
    if (this.shouldStripProtocol && this.linkKind === 'url') {
      displayText = displayText.replace(/^https?:\/\//i, '').replace(/\/$/, '')
    }

    const LeadingIcon = this.linkKind === 'email' ? Mail : this.linkKind === 'phone' ? Phone : null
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

    return renderCellShell(row, (rawStr || null) as TValue, coreNode, this.getShellOptions())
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

  iconLabel(resolver: (value: TValue, row: TData) => string | undefined): this {
    this.textLabelResolver = resolver
    return this
  }

  protected renderCell(row: TData, value: TValue): VNodeChild {
    const truthy = Boolean(value)
    const IconComp =
      this.iconResolver?.(value, row) ??
      this.iconComp ??
      (this.isBoolean ? (truthy ? CheckCircle2 : XCircle) : undefined)

    const colorClass =
      resolveRowOption(this.colorOpt, value, row) ??
      (this.isBoolean ? (truthy ? 'text-primary' : 'text-muted-foreground') : 'text-foreground')

    const textLabel = this.textLabelResolver?.(value, row)
    const coreNode = IconComp
      ? h('span', { class: 'inline-flex items-center gap-1.5' }, [
          h(IconComp, {
            class: cn('size-4 shrink-0', colorClass),
            'aria-hidden': textLabel ? 'true' : undefined,
          }),
          textLabel ? h('span', { class: 'text-xs' }, textLabel) : null,
        ])
      : h('span', { class: 'text-muted-foreground' }, this.placeholderText ?? '—')

    return renderCellShell(row, value, coreNode, this.getShellOptions())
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

  avatarSize(value: ImageDisplaySize): this {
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
    const isMultiple = Array.isArray(value)
    const defaultAlt = typeof this.altOpt === 'function' ? this.altOpt(row) : (this.altOpt ?? '')
    const fallbackText =
      typeof this.fallbackOpt === 'function' ? this.fallbackOpt(row) : (this.fallbackOpt ?? '')
    const items = normalizeDisplayImages(value, defaultAlt)

    const resolvedLayout: ImageDisplayLayout =
      this.layoutOpt ?? (this.isStacked === false ? 'strip' : 'stacked')
    const resolvedShape: ImageDisplayShape =
      this.shapeOpt ??
      (this.isCircular === true
        ? 'circle'
        : this.isCircular === false
          ? 'rounded'
          : isMultiple && resolvedLayout === 'stacked'
            ? 'circle'
            : 'rounded')
    const resolvedSize: ImageDisplaySize = this.thumbSizeOpt ?? (isMultiple ? 'sm' : 'default')

    const coreNode = h(ImageGallery, {
      items,
      multiple: isMultiple,
      shape: resolvedShape,
      aspect: this.aspectOpt,
      size: resolvedSize,
      layout: resolvedLayout,
      limit: this.galleryLimit,
      ring: this.hasRing,
      fallback: fallbackText,
      preview: this.previewEnabled,
      title: resolveText(this.headerText),
    })

    const hasRenderableFallback = Boolean(fallbackText)
    const normalizedRaw = (
      items.length > 0 ? items[0]!.src : hasRenderableFallback ? fallbackText : null
    ) as TValue

    return renderCellShell(row, normalizedRaw, coreNode, this.getShellOptions())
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
    const colorValue = value == null ? '' : String(value).trim()
    const coreNode = colorValue
      ? h(ColorSwatch, { color: colorValue, showLabel: this.showLabelFlag })
      : null

    return renderCellShell(row, (colorValue || null) as TValue, coreNode, this.getShellOptions())
  }
}
