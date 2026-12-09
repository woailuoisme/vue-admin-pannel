import type { EnumCatalogEntry } from '@/lib/enum-catalog'
import type {
  CustomFilterConfig,
  FilterOption,
  QueryBuilderConstraint,
  QueryBuilderFilterConfig,
  SelectFilterConfig,
  TableTabConfig,
  TableTextOrFn,
  TernaryFilterConfig,
} from '../types'

export function selectFilter(key: string, options: Omit<SelectFilterConfig, 'kind' | 'key'>): SelectFilterConfig {
  return {
    kind: 'select',
    key,
    multiple: true,
    searchable: false,
    ...options,
  }
}

export function ternaryFilter(key: string, options: Omit<TernaryFilterConfig, 'kind' | 'key'>): TernaryFilterConfig {
  return {
    kind: 'ternary',
    key,
    mode: 'boolean',
    ...options,
  }
}

export function queryBuilderFilter(
  key: string,
  options: Omit<QueryBuilderFilterConfig, 'kind' | 'key'>,
): QueryBuilderFilterConfig {
  return {
    kind: 'query-builder',
    key,
    ...options,
  }
}

export function customFilter(key: string, options: Omit<CustomFilterConfig, 'kind' | 'key'>): CustomFilterConfig {
  return {
    kind: 'custom',
    key,
    ...options,
  }
}

export function textConstraint(field: string, label: TableTextOrFn): QueryBuilderConstraint {
  return { field, label, type: 'text' }
}

export function numberConstraint(field: string, label: TableTextOrFn): QueryBuilderConstraint {
  return { field, label, type: 'number' }
}

export function booleanConstraint(field: string, label: TableTextOrFn): QueryBuilderConstraint {
  return { field, label, type: 'boolean' }
}

export function dateConstraint(field: string, label: TableTextOrFn): QueryBuilderConstraint {
  return { field, label, type: 'date' }
}

export function selectConstraint(
  field: string,
  options: { label: TableTextOrFn; options: readonly FilterOption[] },
): QueryBuilderConstraint {
  return { field, label: options.label, type: 'select', options: options.options }
}

export function tableTab(key: string, options: Omit<TableTabConfig, 'key'>): TableTabConfig {
  return {
    key,
    ...options,
  }
}

export function tabsFromCatalog<TValue extends string>(
  catalog: { readonly entries: readonly EnumCatalogEntry<TValue>[] },
  filterKey: string,
  allLabel: () => string,
): TableTabConfig[] {
  return [
    tableTab('all', { label: allLabel }),
    ...catalog.entries.map((entry) =>
      tableTab(entry.value, {
        label: entry.tabLabel ?? entry.label,
        filterKey,
        value: entry.value,
      }),
    ),
  ]
}
