import type { Component, VNodeChild } from 'vue'
import type { Action } from '@/components/action'
import type { ImageDisplayAspect, ImageDisplayLayout, ImageDisplayShape, ImageDisplaySize } from '@/components/display'
import { BaseSchemaNodeBuilder, resolveSchemaNodes } from '@/components/schema'
import type { LayoutGridColumns } from '@/lib/layout-grid'
import type { DeepKeyOf, DeepValue } from '@/lib/path'
import type { BadgeVariants } from '@/components/ui/badge'
import type {
  BaseEntryConfig,
  BaseInfolistNode,
  CodeEntryConfig,
  ColorEntryConfig,
  CustomEntryConfig,
  IconEntryConfig,
  ImageEntryConfig,
  InfoStatusTone,
  InfolistNode,
  InfolistNodeInput,
  KeyValueEntryConfig,
  ProgressEntryConfig,
  RatingEntryConfig,
  RepeatableEntryConfig,
  RepeatableTableColumn,
  SparklineEntryConfig,
  TextEntryConfig,
} from './types'

type InfoTextOrFn = string | (() => string)

export function resolveInfolistNodes<TRecord extends object = Record<string, unknown>>(
  items: readonly InfolistNodeInput<TRecord>[],
): InfolistNode<TRecord>[] {
  return resolveSchemaNodes(items)
}

abstract class BaseInfolistNodeBuilder<
  TRecord extends object,
  TConfig extends BaseInfolistNode<TRecord>,
> extends BaseSchemaNodeBuilder<TRecord, TConfig, InfolistNode<TRecord>> {}

abstract class BaseEntryBuilder<
  TRecord extends object,
  TConfig extends BaseEntryConfig<TRecord, TValue>,
  TValue = unknown,
> extends BaseInfolistNodeBuilder<TRecord, TConfig> {
  protected constructor(initial: TConfig) {
    super({ ...initial, role: 'entry' })
  }

  label(value: InfoTextOrFn): this {
    this.config.label = value
    return this
  }

  hint(value: InfoTextOrFn): this {
    this.config.hint = value
    return this
  }

  description(value: string | ((record: TRecord) => string | undefined)): this {
    this.config.description = value
    return this
  }

  placeholder(value: InfoTextOrFn): this {
    this.config.placeholder = value
    return this
  }

  default(value: InfoTextOrFn): this {
    this.config.placeholder = value
    return this
  }

  prefix(value: string | ((value: TValue, record: TRecord) => string | undefined)): this {
    this.config.prefix = value
    return this
  }

  suffix(value: string | ((value: TValue, record: TRecord) => string | undefined)): this {
    this.config.suffix = value
    return this
  }

  tooltip(value: string | ((value: TValue, record: TRecord) => string | undefined)): this {
    this.config.tooltip = value
    return this
  }

  copyable(mode: boolean | 'hover' = true): this {
    this.config.copyable = mode
    return this
  }

  getState(resolver: (record: TRecord) => TValue): this {
    this.config.getState = resolver
    return this
  }

  align(alignment: 'start' | 'center' | 'end'): this {
    this.config.align = alignment
    return this
  }

  action(act: Action<TRecord>): this {
    this.config.action = act
    return this
  }

  override toConfig(): InfolistNode<TRecord> {
    return this.config as unknown as InfolistNode<TRecord>
  }
}

export interface StatusEntryMapItem {
  label: InfoTextOrFn
  variant?: BadgeVariants['variant']
  dot?: InfoStatusTone
  icon?: Component
}

export class TextEntry<TRecord extends object = Record<string, unknown>, TValue = unknown> extends BaseEntryBuilder<
  TRecord,
  TextEntryConfig<TRecord, TValue>,
  TValue
> {
  static make<
    TRecord extends object = Record<string, unknown>,
    TName extends DeepKeyOf<NoInfer<TRecord>> = DeepKeyOf<NoInfer<TRecord>>,
  >(name: TName): TextEntry<TRecord, DeepValue<TRecord, TName>> {
    return new TextEntry<TRecord, DeepValue<TRecord, TName>>({
      kind: 'text',
      name,
      label: name,
    })
  }

  badge(option: NonNullable<TextEntryConfig<TRecord, TValue>['badge']> = true): this {
    this.config.badge = option
    return this
  }

  statusDot(tone: InfoStatusTone | ((value: TValue, record: TRecord) => InfoStatusTone | undefined)): this {
    this.config.statusDot = tone
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  resolveIcon(fn: (value: TValue, record: TRecord) => Component | undefined): this {
    this.config.resolveIcon = fn
    return this
  }

  limit(len: number): this {
    this.config.limit = len
    return this
  }

  limitList(count: number): this {
    this.config.limitList = count
    return this
  }

  mono(enabled = true): this {
    this.config.mono = enabled
    return this
  }

  numeric(enabled = true): this {
    this.config.numeric = enabled
    return this
  }

  format(fn: (value: TValue, record: TRecord) => string): this {
    this.config.format = fn
    return this
  }

  to(target: string | ((record: TRecord) => string | undefined)): this {
    this.config.to = target
    return this
  }

  dateTime(enabled = true): this {
    this.config.dateTime = enabled
    return this
  }

  since(enabled = true): this {
    this.config.since = enabled
    return this
  }

  money(options: boolean | { cents?: boolean; currency?: string; locale?: string } = true): this {
    this.config.money = options
    return this
  }
}

export class StatusEntry<
  TRecord extends object = Record<string, unknown>,
  TValue extends string = string,
> extends BaseEntryBuilder<TRecord, TextEntryConfig<TRecord, TValue>, TValue> {
  static make<
    TRecord extends object = Record<string, unknown>,
    TName extends DeepKeyOf<NoInfer<TRecord>> = DeepKeyOf<NoInfer<TRecord>>,
  >(
    name: TName,
  ): StatusEntry<
    TRecord,
    Extract<DeepValue<TRecord, TName>, string> extends never ? string : Extract<DeepValue<TRecord, TName>, string>
  > {
    return new StatusEntry<
      TRecord,
      Extract<DeepValue<TRecord, TName>, string> extends never ? string : Extract<DeepValue<TRecord, TName>, string>
    >({
      kind: 'text',
      name,
      label: name,
    })
  }

  statusMap(map: Partial<Record<TValue, StatusEntryMapItem>>): this {
    this.config.badge = {
      variant: (v) => map[v]?.variant ?? 'secondary',
      label: (v) => {
        const entry = map[v]
        if (!entry) return v ?? ''
        return typeof entry.label === 'function' ? entry.label() : entry.label
      },
    }
    this.config.statusDot = (v) => map[v]?.dot
    this.config.resolveIcon = (v) => map[v]?.icon
    return this
  }
}

export class MoneyEntry<TRecord extends object = Record<string, unknown>, TValue = number> extends BaseEntryBuilder<
  TRecord,
  TextEntryConfig<TRecord, TValue>,
  TValue
> {
  private moneyCfg: { cents?: boolean; currency?: string; locale?: string } = {
    cents: true,
    currency: 'CNY',
  }

  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): MoneyEntry<TRecord, number> {
    const entry = new MoneyEntry<TRecord, number>({
      kind: 'text',
      name,
      label: name,
      numeric: true,
      money: { cents: true, currency: 'CNY' },
    })
    return entry
  }

  cents(enabled = true): this {
    this.moneyCfg.cents = enabled
    this.config.money = { ...this.moneyCfg }
    return this
  }

  currency(code: string): this {
    this.moneyCfg.currency = code
    this.config.money = { ...this.moneyCfg }
    return this
  }

  locale(loc: string): this {
    this.moneyCfg.locale = loc
    this.config.money = { ...this.moneyCfg }
    return this
  }
}

export class NumberEntry<TRecord extends object = Record<string, unknown>, TValue = number> extends BaseEntryBuilder<
  TRecord,
  TextEntryConfig<TRecord, TValue>,
  TValue
> {
  private numberCfg: { decimals?: number; locale?: string; trend?: boolean } = {}

  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): NumberEntry<TRecord, number> {
    return new NumberEntry<TRecord, number>({
      kind: 'text',
      name,
      label: name,
      numeric: true,
      number: {},
    })
  }

  decimals(count: number): this {
    this.numberCfg.decimals = count
    this.config.number = { ...this.numberCfg }
    return this
  }

  locale(loc: string): this {
    this.numberCfg.locale = loc
    this.config.number = { ...this.numberCfg }
    return this
  }

  trend(enabled = true): this {
    this.numberCfg.trend = enabled
    this.config.number = { ...this.numberCfg }
    return this
  }
}

export class DateTimeEntry<
  TRecord extends object = Record<string, unknown>,
  TValue = string | null,
> extends BaseEntryBuilder<TRecord, TextEntryConfig<TRecord, TValue>, TValue> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): DateTimeEntry<TRecord, string | null> {
    return new DateTimeEntry<TRecord, string | null>({
      kind: 'text',
      name,
      label: name,
      dateTime: true,
    })
  }

  since(enabled = true): this {
    this.config.since = enabled
    return this
  }

  pattern(fmt: string): this {
    this.config.dateTimePattern = fmt
    return this
  }

  format(fn: (value: TValue, record: TRecord) => string): this {
    this.config.format = fn
    return this
  }
}

export class LinkEntry<TRecord extends object = Record<string, unknown>, TValue = string> extends BaseEntryBuilder<
  TRecord,
  TextEntryConfig<TRecord, TValue>,
  TValue
> {
  private linkCfg: NonNullable<TextEntryConfig<TRecord, TValue>['link']> = {
    kind: 'url',
    external: true,
  }

  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): LinkEntry<TRecord, string> {
    return new LinkEntry<TRecord, string>({
      kind: 'text',
      name,
      label: name,
      link: { kind: 'url', external: true },
    })
  }

  url(): this {
    this.linkCfg.kind = 'url'
    this.linkCfg.external ??= true
    this.config.link = { ...this.linkCfg }
    return this
  }

  email(): this {
    this.linkCfg.kind = 'email'
    this.linkCfg.external = false
    this.config.link = { ...this.linkCfg }
    return this
  }

  phone(): this {
    this.linkCfg.kind = 'phone'
    this.linkCfg.external = false
    this.config.link = { ...this.linkCfg }
    return this
  }

  external(enabled = true): this {
    this.linkCfg.external = enabled
    this.config.link = { ...this.linkCfg }
    return this
  }

  stripProtocol(enabled = true): this {
    this.linkCfg.stripProtocol = enabled
    this.config.link = { ...this.linkCfg }
    return this
  }

  href(fn: (value: TValue, record: TRecord) => string): this {
    this.linkCfg.href = fn
    this.config.link = { ...this.linkCfg }
    return this
  }

  linkLabel(fn: (value: TValue, record: TRecord) => string): this {
    this.linkCfg.label = fn
    this.config.link = { ...this.linkCfg }
    return this
  }
}

export class IconEntry<TRecord extends object = Record<string, unknown>, TValue = unknown> extends BaseEntryBuilder<
  TRecord,
  IconEntryConfig<TRecord, TValue>,
  TValue
> {
  static make<
    TRecord extends object = Record<string, unknown>,
    TName extends DeepKeyOf<NoInfer<TRecord>> = DeepKeyOf<NoInfer<TRecord>>,
  >(name: TName): IconEntry<TRecord, DeepValue<TRecord, TName>> {
    return new IconEntry<TRecord, DeepValue<TRecord, TName>>({
      kind: 'icon',
      name,
      label: name,
    })
  }

  boolean(enabled = true): this {
    this.config.boolean = enabled
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  resolveIcon(fn: (value: TValue, record: TRecord) => Component | undefined): this {
    this.config.resolveIcon = fn
    return this
  }

  color(cls: string | ((value: TValue, record: TRecord) => string | undefined)): this {
    this.config.color = cls
    return this
  }

  valueLabel(fn: (value: TValue, record: TRecord) => string | undefined): this {
    this.config.valueLabel = fn
    return this
  }
}

export class ImageEntry<TRecord extends object = Record<string, unknown>, TValue = unknown> extends BaseEntryBuilder<
  TRecord,
  ImageEntryConfig<TRecord, TValue>,
  TValue
> {
  static make<
    TRecord extends object = Record<string, unknown>,
    TName extends DeepKeyOf<NoInfer<TRecord>> = DeepKeyOf<NoInfer<TRecord>>,
  >(name: TName): ImageEntry<TRecord, DeepValue<TRecord, TName>> {
    return new ImageEntry<TRecord, DeepValue<TRecord, TName>>({
      kind: 'image',
      name,
      label: name,
    })
  }

  circular(enabled = true): this {
    this.config.circular = enabled
    return this
  }

  stacked(enabled = true): this {
    this.config.stacked = enabled
    return this
  }

  shape(value: ImageDisplayShape): this {
    this.config.shape = value
    return this
  }

  aspect(value: ImageDisplayAspect): this {
    this.config.aspect = value
    return this
  }

  layout(value: ImageDisplayLayout): this {
    this.config.layout = value
    return this
  }

  preview(enabled = true): this {
    this.config.preview = enabled
    return this
  }

  ring(enabled = true): this {
    this.config.ring = enabled
    return this
  }

  limit(count: number): this {
    this.config.limit = count
    return this
  }

  thumbSize(size: ImageDisplaySize): this {
    this.config.thumbSize = size
    return this
  }

  alt(value: string | ((record: TRecord) => string)): this {
    this.config.alt = value
    return this
  }

  fallback(value: string | ((record: TRecord) => string)): this {
    this.config.fallback = value
    return this
  }
}

export class ColorEntry<TRecord extends object = Record<string, unknown>, TValue = string> extends BaseEntryBuilder<
  TRecord,
  ColorEntryConfig<TRecord, TValue>,
  TValue
> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): ColorEntry<TRecord, string> {
    return new ColorEntry<TRecord, string>({
      kind: 'color',
      name,
      label: name,
    })
  }

  showLabel(enabled = true): this {
    this.config.showLabel = enabled
    return this
  }
}

export class CodeEntry<TRecord extends object = Record<string, unknown>, TValue = unknown> extends BaseEntryBuilder<
  TRecord,
  CodeEntryConfig<TRecord, TValue>,
  TValue
> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): CodeEntry<TRecord, unknown> {
    return new CodeEntry<TRecord, unknown>({
      kind: 'code',
      name,
      label: name,
    })
  }

  language(lang: string): this {
    this.config.language = lang
    return this
  }

  lineNumbers(enabled = true): this {
    this.config.lineNumbers = enabled
    return this
  }
}

export class KeyValueEntry<
  TRecord extends object = Record<string, unknown>,
  TValue = Record<string, unknown>,
> extends BaseEntryBuilder<TRecord, KeyValueEntryConfig<TRecord, TValue>, TValue> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): KeyValueEntry<TRecord, Record<string, unknown>> {
    return new KeyValueEntry<TRecord, Record<string, unknown>>({
      kind: 'key-value',
      name,
      label: name,
    })
  }

  keyLabel(text: InfoTextOrFn): this {
    this.config.keyLabel = text
    return this
  }

  valueLabel(text: InfoTextOrFn): this {
    this.config.valueLabel = text
    return this
  }
}

export class ProgressEntry<TRecord extends object = Record<string, unknown>> extends BaseEntryBuilder<
  TRecord,
  ProgressEntryConfig<TRecord, number>,
  number
> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): ProgressEntry<TRecord> {
    return new ProgressEntry<TRecord>({
      kind: 'progress',
      name,
      label: name,
    })
  }

  max(value: number | ((record: TRecord) => number)): this {
    this.config.max = value
    return this
  }

  lowThreshold(value: number): this {
    this.config.lowThreshold = value
    return this
  }

  showPercent(enabled = true): this {
    this.config.showPercent = enabled
    return this
  }

  formatLabel(fn: (value: number, max: number, record: TRecord) => string): this {
    this.config.formatLabel = fn
    return this
  }
}

export class RatingEntry<TRecord extends object = Record<string, unknown>> extends BaseEntryBuilder<
  TRecord,
  RatingEntryConfig<TRecord, number>,
  number
> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): RatingEntry<TRecord> {
    return new RatingEntry<TRecord>({
      kind: 'rating',
      name,
      label: name,
    })
  }

  max(stars: number): this {
    this.config.max = stars
    return this
  }

  showValue(enabled = true): this {
    this.config.showValue = enabled
    return this
  }

  reviewCount(resolver: (record: TRecord) => number | undefined): this {
    this.config.reviewCount = resolver
    return this
  }
}

export class SparklineEntry<TRecord extends object = Record<string, unknown>> extends BaseEntryBuilder<
  TRecord,
  SparklineEntryConfig<TRecord, readonly number[]>,
  readonly number[]
> {
  static make<TRecord extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): SparklineEntry<TRecord> {
    return new SparklineEntry<TRecord>({
      kind: 'sparkline',
      name,
      label: name,
    })
  }

  showLatest(enabled = true): this {
    this.config.showLatest = enabled
    return this
  }

  showDelta(enabled = true): this {
    this.config.showDelta = enabled
    return this
  }

  formatValue(fn: (value: number, record: TRecord) => string): this {
    this.config.formatValue = fn
    return this
  }

  tone(value: 'auto' | 'primary' | 'destructive' | 'neutral'): this {
    this.config.tone = value
    return this
  }
}

export class RepeatableEntry<
  TRecord extends object = Record<string, unknown>,
  TItem extends object = Record<string, unknown>,
> extends BaseEntryBuilder<TRecord, RepeatableEntryConfig<TRecord, TItem>, readonly TItem[]> {
  static make<TRecord extends object = Record<string, unknown>, TItem extends object = Record<string, unknown>>(
    name: DeepKeyOf<NoInfer<TRecord>>,
  ): RepeatableEntry<TRecord, TItem> {
    return new RepeatableEntry<TRecord, TItem>({
      kind: 'repeatable',
      name,
      label: name,
      schema: [],
    })
  }

  layout(value: 'cards' | 'table'): this {
    this.config.layout = value
    return this
  }

  columns(cols: LayoutGridColumns): this {
    this.config.columns = cols
    return this
  }

  tableColumns(cols: readonly RepeatableTableColumn[]): this {
    this.config.tableColumns = cols
    return this
  }

  schema(items: readonly InfolistNodeInput<TItem>[]): this {
    this.config.schema = resolveInfolistNodes(items)
    return this
  }

  emptyText(text: InfoTextOrFn): this {
    this.config.emptyText = text
    return this
  }
}

export class CustomEntry<TRecord extends object = Record<string, unknown>, TValue = unknown> extends BaseEntryBuilder<
  TRecord,
  CustomEntryConfig<TRecord, TValue>,
  TValue
> {
  static make<
    TRecord extends object = Record<string, unknown>,
    TName extends DeepKeyOf<NoInfer<TRecord>> = DeepKeyOf<NoInfer<TRecord>>,
  >(name: TName): CustomEntry<TRecord, DeepValue<TRecord, TName>> {
    return new CustomEntry<TRecord, DeepValue<TRecord, TName>>({
      kind: 'custom',
      name,
      label: name,
      render: () => null,
    })
  }

  render(renderer: (record: TRecord, value: TValue) => VNodeChild): this {
    this.config.render = renderer
    return this
  }
}

export { Callout, Fieldset, Flex, Grid, Section, Tab, Tabs } from '@/components/schema'
