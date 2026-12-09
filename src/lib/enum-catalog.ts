import type { Component } from 'vue'

export type EnumBadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive'
export type EnumStatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
export type EnumButtonColor = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

export interface EnumColumnOption {
  label: () => string
  variant?: EnumBadgeVariant
  dot?: EnumStatusTone
}

export interface EnumCatalogEntry<TValue extends string> {
  value: TValue
  label: () => string
  tabLabel?: () => string
  variant?: EnumBadgeVariant
  dot?: EnumStatusTone
  color?: EnumButtonColor
  icon?: Component
}

/**
 * Filament Enum 风格的状态字典构造器：
 * 单一定义同时驱动表格 StatusColumn、SelectColumn、TableTab、SelectFilter、表单选项与跨模块徽章。
 */
export function defineEnumCatalog<TValue extends string>(entries: readonly EnumCatalogEntry<TValue>[]) {
  const byValue = new Map<TValue, EnumCatalogEntry<TValue>>(entries.map((entry) => [entry.value, entry] as const))

  function get(value: TValue): EnumCatalogEntry<TValue> | undefined {
    return byValue.get(value)
  }

  function getLabel(value: TValue): string {
    return byValue.get(value)?.label() ?? String(value)
  }

  function getVariant(value: string, fallback: EnumBadgeVariant = 'outline'): EnumBadgeVariant {
    return byValue.get(value as TValue)?.variant ?? fallback
  }

  function getDot(value: TValue): EnumStatusTone | undefined {
    return byValue.get(value)?.dot
  }

  function toColumnOptions(): Record<TValue, EnumColumnOption> {
    const map = {} as Record<TValue, EnumColumnOption>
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

  function toColors(): Partial<Record<TValue, EnumButtonColor>> {
    const map: Partial<Record<TValue, EnumButtonColor>> = {}
    for (const entry of entries) {
      if (entry.color) {
        map[entry.value] = entry.color
      }
    }
    return map
  }

  return {
    entries,
    get,
    getLabel,
    getVariant,
    getDot,
    toColumnOptions,
    toLazyFilterOptions,
    toOptions,
    toColors,
  }
}
