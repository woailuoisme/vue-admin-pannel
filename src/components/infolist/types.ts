import type { Component, VNodeChild } from 'vue'
import type { BadgeVariants } from '@/components/ui/badge'

export type InfoStatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export interface BaseInfolistNode<TRecord = Record<string, unknown>> {
  key?: string
  hidden?: boolean | ((record: TRecord) => boolean)
  columnSpan?: 1 | 2 | 3 | 4 | 'full'
}

export interface BaseEntryConfig<
  TRecord = Record<string, unknown>,
  TValue = unknown,
> extends BaseInfolistNode<TRecord> {
  name: string
  label: string | (() => string)
  hint?: string | (() => string)
  placeholder?: string | (() => string)
  tooltip?: string | ((value: TValue, record: TRecord) => string | undefined)
  copyable?: boolean | 'hover'
  getState?: (record: TRecord) => TValue
  align?: 'start' | 'center' | 'end'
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
  money?: boolean | { cents?: boolean; currency?: string }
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
  limit?: number
  avatarSize?: 'sm' | 'default' | 'lg'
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

export interface RepeatableTableColumn {
  key: string
  label: string | (() => string)
  align?: 'start' | 'center' | 'end'
}

export interface RepeatableEntryConfig<
  TRecord = Record<string, unknown>,
  TItem extends Record<string, unknown> = Record<string, unknown>,
> extends BaseEntryConfig<TRecord, readonly TItem[]> {
  kind: 'repeatable'
  layout?: 'cards' | 'table'
  columns?: 1 | 2 | 3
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
  | RepeatableEntryConfig<TRecord>
  | CustomEntryConfig<TRecord>

export interface InfoSectionConfig<
  TRecord = Record<string, unknown>,
> extends BaseInfolistNode<TRecord> {
  kind: 'section'
  heading?: string | (() => string)
  description?: string | (() => string)
  collapsible?: boolean
  defaultOpen?: boolean
  columns?: 1 | 2 | 3 | 4
  children: readonly InfolistNode<TRecord>[]
}

export interface InfoGridConfig<
  TRecord = Record<string, unknown>,
> extends BaseInfolistNode<TRecord> {
  kind: 'grid'
  columns?: 1 | 2 | 3 | 4
  children: readonly InfolistNode<TRecord>[]
}

export interface InfoTabConfig<TRecord = Record<string, unknown>> {
  key: string
  label: string | (() => string)
  columns?: 1 | 2 | 3 | 4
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
