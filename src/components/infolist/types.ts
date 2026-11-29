import type { Component, VNodeChild } from 'vue'
import type { Action } from '@/components/action'
import type {
  DisplayImageInput,
  ImageDisplayAspect,
  ImageDisplayLayout,
  ImageDisplayShape,
  ImageDisplaySize,
  StatusDotTone,
} from '@/components/display'
import type { LayoutColumnSpan, LayoutGridColumns } from '@/lib/layout-grid'
import type { BadgeVariants } from '@/components/ui/badge'

export type InfoStatusTone = StatusDotTone

export interface BaseInfolistNode<TRecord = Record<string, unknown>> {
  key?: string
  hidden?: boolean | ((record: TRecord) => boolean)
  visible?: boolean | ((record: TRecord) => boolean)
  columnSpan?: LayoutColumnSpan
}

export interface BaseEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseInfolistNode<TRecord> {
  name: string
  label: string | (() => string)
  hint?: string | (() => string)
  description?: string | ((record: TRecord) => string | undefined)
  placeholder?: string | (() => string)
  prefix?: string | ((value: TValue, record: TRecord) => string | undefined)
  suffix?: string | ((value: TValue, record: TRecord) => string | undefined)
  tooltip?: string | ((value: TValue, record: TRecord) => string | undefined)
  copyable?: boolean | 'hover'
  getState?: (record: TRecord) => TValue
  align?: 'start' | 'center' | 'end'
  action?: Action<TRecord>
}

export interface TextEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'text'
  badge?:
    | boolean
    | {
        variant?:
          | BadgeVariants['variant']
          | ((value: TValue, record: TRecord) => BadgeVariants['variant'])
        label?: (value: TValue, record: TRecord) => string
      }
  statusDot?: InfoStatusTone | ((value: TValue, record: TRecord) => InfoStatusTone | undefined)
  icon?: Component
  resolveIcon?: (value: TValue, record: TRecord) => Component | undefined
  dateTime?: boolean
  since?: boolean
  money?: boolean | { cents?: boolean; currency?: string; locale?: string }
  number?: boolean | { decimals?: number; locale?: string; trend?: boolean }
  link?: {
    kind?: 'url' | 'email' | 'phone'
    external?: boolean
    stripProtocol?: boolean
    href?: (value: TValue, record: TRecord) => string
    label?: (value: TValue, record: TRecord) => string
  }
  limit?: number
  limitList?: number
  mono?: boolean
  numeric?: boolean
  format?: (value: TValue, record: TRecord) => string
  to?: string | ((record: TRecord) => string | undefined)
}

export interface IconEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'icon'
  boolean?: boolean
  icon?: Component
  resolveIcon?: (value: TValue, record: TRecord) => Component | undefined
  color?: string | ((value: TValue, record: TRecord) => string | undefined)
  valueLabel?: (value: TValue, record: TRecord) => string | undefined
}

export interface ImageEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'image'
  circular?: boolean
  stacked?: boolean
  shape?: ImageDisplayShape
  aspect?: ImageDisplayAspect
  layout?: ImageDisplayLayout
  preview?: boolean
  ring?: boolean
  limit?: number
  avatarSize?: ImageDisplaySize
  alt?: string | ((record: TRecord) => string)
  fallback?: string | ((record: TRecord) => string)
}

export interface ColorEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'color'
  showLabel?: boolean
}

export interface CodeEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'code'
  language?: string
  lineNumbers?: boolean
}

export interface KeyValueEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'key-value'
  keyLabel?: string | (() => string)
  valueLabel?: string | (() => string)
}

export interface ProgressEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = number,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'progress'
  max?: number | ((record: TRecord) => number)
  lowThreshold?: number
  showPercent?: boolean
  formatLabel?: (value: number, max: number, record: TRecord) => string
}

export interface RatingEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = number,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'rating'
  max?: number
  showValue?: boolean
  reviewCount?: (record: TRecord) => number | undefined
}

export interface SparklineEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = readonly number[],
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'sparkline'
  showLatest?: boolean
  showDelta?: boolean
  formatValue?: (value: number, record: TRecord) => string
  tone?: 'auto' | 'primary' | 'destructive' | 'neutral'
}

export interface RepeatableTableColumn {
  key: string
  label: string | (() => string)
  align?: 'start' | 'center' | 'end'
}

export interface RepeatableEntryConfig<
  TRecord = Record<string, unknown>,
  TItem extends object = Record<string, unknown>,
> extends BaseEntryConfig<TRecord, readonly TItem[]> {
  kind: 'repeatable'
  layout?: 'cards' | 'table'
  columns?: LayoutGridColumns
  tableColumns?: readonly RepeatableTableColumn[]
  schema: readonly InfolistNode<TItem>[]
  emptyText?: string | (() => string)
}

export interface CustomEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseEntryConfig<TRecord, TValue> {
  kind: 'custom'
  render: (record: TRecord, value: TValue) => VNodeChild
}

export type InfolistEntryConfig<TRecord = Record<string, unknown>> =
  | TextEntryConfig<TRecord>
  | IconEntryConfig<TRecord>
  | ImageEntryConfig<TRecord>
  | ColorEntryConfig<TRecord>
  | CodeEntryConfig<TRecord>
  | KeyValueEntryConfig<TRecord>
  | ProgressEntryConfig<TRecord>
  | RatingEntryConfig<TRecord>
  | SparklineEntryConfig<TRecord>
  | RepeatableEntryConfig<TRecord>
  | CustomEntryConfig<TRecord>

export interface InfoSectionConfig<
  TRecord = Record<string, unknown>,
> extends BaseInfolistNode<TRecord> {
  kind: 'section'
  heading?: string | (() => string)
  description?: string | (() => string)
  icon?: Component
  collapsible?: boolean
  defaultOpen?: boolean
  compact?: boolean
  columns?: LayoutGridColumns
  children: readonly InfolistNode<TRecord>[]
}

export interface InfoGridConfig<
  TRecord = Record<string, unknown>,
> extends BaseInfolistNode<TRecord> {
  kind: 'grid'
  columns?: LayoutGridColumns
  children: readonly InfolistNode<TRecord>[]
}

export interface InfoTabConfig<TRecord = Record<string, unknown>> {
  key: string
  label: string | (() => string)
  badge?: string | (() => string)
  icon?: Component
  columns?: LayoutGridColumns
  children: readonly InfolistNode<TRecord>[]
}

export interface InfoTabsConfig<
  TRecord = Record<string, unknown>,
> extends BaseInfolistNode<TRecord> {
  kind: 'tabs'
  tabs: readonly InfoTabConfig<TRecord>[]
}

export type InfolistNode<TRecord = Record<string, unknown>> =
  | InfolistEntryConfig<TRecord>
  | InfoSectionConfig<TRecord>
  | InfoGridConfig<TRecord>
  | InfoTabsConfig<TRecord>

export interface InfolistNodeBuilderLike<TRecord = Record<string, unknown>> {
  toConfig: () => InfolistNode<TRecord>
}

export type InfolistNodeInput<TRecord = Record<string, unknown>> =
  | InfolistNodeBuilderLike<TRecord>
  | InfolistNode<TRecord>

export type InfolistImageInput = DisplayImageInput
