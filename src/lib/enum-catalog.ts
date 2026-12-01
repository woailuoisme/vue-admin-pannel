import type { Component } from 'vue'
import type { StatusBadgeEntry, StatusDotTone } from '@/components/display'
import type { ToggleButtonColor } from '@/components/form'
import { TableTab, type StatusColumnEntry } from '@/components/table'

export type EnumBadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive'

export interface EnumCatalogEntry<TValue extends string> {
  value: TValue
  label: () => string
  tabLabel?: () => string
  variant?: EnumBadgeVariant
  dot?: StatusDotTone
  color?: ToggleButtonColor
  icon?: Component
}

/**
 * Filament Enum 风格的状态字典构造器：
 * 单一定义同时驱动表格 StatusColumn、SelectColumn、TableTab、SelectFilter、表单选项与跨模块徽章。
 */
export function defineEnumCatalog<TValue extends string>(
  entries: readonly EnumCatalogEntry<TValue>[],
) {
  const byValue = new Map<TValue, EnumCatalogEntry<TValue>>(
    entries.map((entry) => [entry.value, entry] as const),
  )

  function get(value: TValue): EnumCatalogEntry<TValue> | undefined {
    return byValue.get(value)
  }

  function getVariant(value: string, fallback: EnumBadgeVariant = 'outline'): EnumBadgeVariant {
    return byValue.get(value as TValue)?.variant ?? fallback
  }

  function getDot(value: TValue): StatusDotTone | undefined {
    return byValue.get(value)?.dot
  }

  function toColumnOptions(): Record<TValue, StatusColumnEntry> {
    const map = {} as Record<TValue, StatusColumnEntry>
    for (const entry of entries) {
      map[entry.value] = {
        label: entry.label,
        variant: entry.variant,
        dot: entry.dot,
      }
    }
    return map
  }

  function toLazyFilterOptions(): Array<{ label: () => string; value: TValue }> {
    return entries.map((entry) => ({
      label: entry.label,
      value: entry.value,
    }))
  }

  function toOptions(): Array<{ label: string; value: TValue; icon?: Component }> {
    return entries.map((entry) => ({
      label: entry.label(),
      value: entry.value,
      ...(entry.icon ? { icon: entry.icon } : {}),
    }))
  }

  function toColors(): Partial<Record<TValue, ToggleButtonColor>> {
    const map: Partial<Record<TValue, ToggleButtonColor>> = {}
    for (const entry of entries) {
      if (entry.color) {
        map[entry.value] = entry.color
      }
    }
    return map
  }

  function toTabs(filterKey: string, allLabel: () => string): TableTab[] {
    return [
      TableTab.make('all').label(allLabel),
      ...entries.map((entry) =>
        TableTab.make(entry.value)
          .label(entry.tabLabel ?? entry.label)
          .filter(filterKey, entry.value),
      ),
    ]
  }

  function toEntryOptions(): Record<TValue, StatusBadgeEntry> {
    return toColumnOptions()
  }

  return {
    entries,
    get,
    getVariant,
    getDot,
    toColumnOptions,
    toEntryOptions,
    toLazyFilterOptions,
    toOptions,
    toColors,
    toTabs,
  }
}
