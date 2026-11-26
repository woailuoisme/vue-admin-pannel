import type {
  CodeEntryConfig,
  ColorEntryConfig,
  CustomEntryConfig,
  IconEntryConfig,
  ImageEntryConfig,
  InfoGridConfig,
  InfoSectionConfig,
  InfoTabsConfig,
  KeyValueEntryConfig,
  RepeatableEntryConfig,
  TextEntryConfig,
} from './types'

export function resolveInfoText(value: string | (() => string) | undefined): string {
  if (!value) return ''
  return typeof value === 'function' ? value() : value
}

export function resolvePathValue(record: unknown, path: string): unknown {
  if (!record || typeof record !== 'object' || !path) return undefined
  const segments = path.split('.')
  let current: unknown = record
  for (const segment of segments) {
    if (current == null || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[segment]
  }
  return current
}

export function resolveInfoGridClass(columns: 1 | 2 | 3 | 4 = 1): string {
  switch (columns) {
    case 2:
      return 'grid-cols-1 sm:grid-cols-2'
    case 3:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    case 4:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
    default:
      return 'grid-cols-1'
  }
}

export function resolveInfoSpanClass(span?: 1 | 2 | 3 | 4 | 'full'): string {
  switch (span) {
    case 'full':
      return 'col-span-full'
    case 2:
      return 'sm:col-span-2'
    case 3:
      return 'lg:col-span-3'
    case 4:
      return 'lg:col-span-4'
    default:
      return ''
  }
}

export function textEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<TextEntryConfig<TRecord, TValue>, 'kind'>,
): TextEntryConfig<TRecord, TValue> {
  return { kind: 'text', ...config }
}

export function iconEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<IconEntryConfig<TRecord, TValue>, 'kind'>,
): IconEntryConfig<TRecord, TValue> {
  return { kind: 'icon', ...config }
}

export function imageEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<ImageEntryConfig<TRecord, TValue>, 'kind'>,
): ImageEntryConfig<TRecord, TValue> {
  return { kind: 'image', ...config }
}

export function colorEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<ColorEntryConfig<TRecord, TValue>, 'kind'>,
): ColorEntryConfig<TRecord, TValue> {
  return { kind: 'color', ...config }
}

export function codeEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<CodeEntryConfig<TRecord, TValue>, 'kind'>,
): CodeEntryConfig<TRecord, TValue> {
  return { kind: 'code', ...config }
}

export function keyValueEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<KeyValueEntryConfig<TRecord, TValue>, 'kind'>,
): KeyValueEntryConfig<TRecord, TValue> {
  return { kind: 'key-value', ...config }
}

export function repeatableEntry<
  TRecord = Record<string, unknown>,
  TItem extends Record<string, unknown> = Record<string, unknown>,
>(
  config: Omit<RepeatableEntryConfig<TRecord, TItem>, 'kind'>,
): RepeatableEntryConfig<TRecord, TItem> {
  return { kind: 'repeatable', ...config }
}

export function customEntry<TRecord = Record<string, unknown>, TValue = unknown>(
  config: Omit<CustomEntryConfig<TRecord, TValue>, 'kind'>,
): CustomEntryConfig<TRecord, TValue> {
  return { kind: 'custom', ...config }
}

export function infoSection<TRecord = Record<string, unknown>>(
  config: Omit<InfoSectionConfig<TRecord>, 'kind'>,
): InfoSectionConfig<TRecord> {
  return { kind: 'section', ...config }
}

export function infoGrid<TRecord = Record<string, unknown>>(
  config: Omit<InfoGridConfig<TRecord>, 'kind'>,
): InfoGridConfig<TRecord> {
  return { kind: 'grid', ...config }
}

export function infoTabs<TRecord = Record<string, unknown>>(
  config: Omit<InfoTabsConfig<TRecord>, 'kind'>,
): InfoTabsConfig<TRecord> {
  return { kind: 'tabs', ...config }
}
