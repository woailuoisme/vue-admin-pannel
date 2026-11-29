import type { Component, VNodeChild } from 'vue'
import type { FilterValue } from '@/lib/api-types'
import type {
  CustomFilterConfig,
  CustomFilterRenderContext,
  FilterOption,
  QueryBuilderConstraint,
  QueryBuilderFilterConfig,
  QueryConstraintInput,
  QueryConstraintType,
  SelectFilterConfig,
  TableFilterConfig,
  TableFilterInput,
  TableTabConfig,
  TableTabInput,
  TernaryFilterConfig,
} from '../types'

export type FilterTextOrFn = string | (() => string)

export interface FilterOptionInput {
  label: FilterTextOrFn
  value: string
}

function resolveFilterText(value: FilterTextOrFn): string {
  return typeof value === 'function' ? value() : value
}

function resolveFilterOptions(options: readonly FilterOptionInput[]): readonly FilterOption[] {
  return options.map((opt) => ({
    label: resolveFilterText(opt.label),
    value: opt.value,
  }))
}

export class SelectFilter {
  private readonly keyName: string
  private labelValue: FilterTextOrFn
  private multipleValue = true
  private searchableValue = false
  private optionItems: readonly FilterOptionInput[] = []

  private constructor(key: string) {
    this.keyName = key
    this.labelValue = key
  }

  static make(key: string): SelectFilter {
    return new SelectFilter(key)
  }

  label(value: FilterTextOrFn): this {
    this.labelValue = value
    return this
  }

  multiple(enabled = true): this {
    this.multipleValue = enabled
    return this
  }

  single(): this {
    this.multipleValue = false
    return this
  }

  searchable(enabled = true): this {
    this.searchableValue = enabled
    return this
  }

  options(items: readonly FilterOptionInput[]): this {
    this.optionItems = items
    return this
  }

  toConfig(): SelectFilterConfig {
    return {
      kind: 'select',
      key: this.keyName,
      label: resolveFilterText(this.labelValue),
      multiple: this.multipleValue,
      searchable: this.searchableValue,
      options: resolveFilterOptions(this.optionItems),
    }
  }
}

export class TernaryFilter {
  private readonly keyName: string
  private labelValue: FilterTextOrFn
  private modeValue: 'boolean' | 'nullable' = 'boolean'
  private placeholderValue?: FilterTextOrFn
  private trueLabelValue?: FilterTextOrFn
  private falseLabelValue?: FilterTextOrFn

  private constructor(key: string) {
    this.keyName = key
    this.labelValue = key
  }

  static make(key: string): TernaryFilter {
    return new TernaryFilter(key)
  }

  label(value: FilterTextOrFn): this {
    this.labelValue = value
    return this
  }

  nullable(enabled = true): this {
    this.modeValue = enabled ? 'nullable' : 'boolean'
    return this
  }

  mode(value: 'boolean' | 'nullable'): this {
    this.modeValue = value
    return this
  }

  placeholder(value: FilterTextOrFn): this {
    this.placeholderValue = value
    return this
  }

  trueLabel(value: FilterTextOrFn): this {
    this.trueLabelValue = value
    return this
  }

  falseLabel(value: FilterTextOrFn): this {
    this.falseLabelValue = value
    return this
  }

  toConfig(): TernaryFilterConfig {
    return {
      kind: 'ternary',
      key: this.keyName,
      label: resolveFilterText(this.labelValue),
      mode: this.modeValue,
      placeholder: this.placeholderValue ? resolveFilterText(this.placeholderValue) : undefined,
      trueLabel: this.trueLabelValue ? resolveFilterText(this.trueLabelValue) : undefined,
      falseLabel: this.falseLabelValue ? resolveFilterText(this.falseLabelValue) : undefined,
    }
  }
}

abstract class BaseConstraint {
  protected readonly fieldName: string
  protected readonly constraintType: QueryConstraintType
  protected labelValue: FilterTextOrFn

  protected constructor(field: string, type: QueryConstraintType) {
    this.fieldName = field
    this.constraintType = type
    this.labelValue = field
  }

  label(value: FilterTextOrFn): this {
    this.labelValue = value
    return this
  }

  toConfig(): QueryBuilderConstraint {
    return {
      field: this.fieldName,
      label: resolveFilterText(this.labelValue),
      type: this.constraintType,
    }
  }
}

export class TextConstraint extends BaseConstraint {
  static make(field: string): TextConstraint {
    return new TextConstraint(field, 'text')
  }
}

export class NumberConstraint extends BaseConstraint {
  static make(field: string): NumberConstraint {
    return new NumberConstraint(field, 'number')
  }
}

export class BooleanConstraint extends BaseConstraint {
  static make(field: string): BooleanConstraint {
    return new BooleanConstraint(field, 'boolean')
  }
}

export class DateConstraint extends BaseConstraint {
  static make(field: string): DateConstraint {
    return new DateConstraint(field, 'date')
  }
}

export class SelectConstraint extends BaseConstraint {
  private optionItems: readonly FilterOptionInput[] = []

  static make(field: string): SelectConstraint {
    return new SelectConstraint(field, 'select')
  }

  options(items: readonly FilterOptionInput[]): this {
    this.optionItems = items
    return this
  }

  override toConfig(): QueryBuilderConstraint {
    return {
      ...super.toConfig(),
      options: resolveFilterOptions(this.optionItems),
    }
  }
}

export class QueryBuilder {
  private readonly keyName: string
  private labelValue: FilterTextOrFn
  private constraintItems: readonly QueryConstraintInput[] = []

  private constructor(key: string) {
    this.keyName = key
    this.labelValue = key
  }

  static make(key: string): QueryBuilder {
    return new QueryBuilder(key)
  }

  label(value: FilterTextOrFn): this {
    this.labelValue = value
    return this
  }

  constraints(items: readonly QueryConstraintInput[]): this {
    this.constraintItems = items
    return this
  }

  toConfig(): QueryBuilderFilterConfig {
    return {
      kind: 'query-builder',
      key: this.keyName,
      label: resolveFilterText(this.labelValue),
      constraints: this.constraintItems.map((item) =>
        'toConfig' in item ? item.toConfig() : item,
      ),
    }
  }
}

export class CustomFilter {
  private readonly keyName: string
  private labelValue: FilterTextOrFn
  private renderFn?: (ctx: CustomFilterRenderContext) => VNodeChild
  private formatChipFn?: (value: FilterValue) => string

  private constructor(key: string) {
    this.keyName = key
    this.labelValue = key
  }

  static make(key: string): CustomFilter {
    return new CustomFilter(key)
  }

  label(value: FilterTextOrFn): this {
    this.labelValue = value
    return this
  }

  render(fn: (ctx: CustomFilterRenderContext) => VNodeChild): this {
    this.renderFn = fn
    return this
  }

  formatChipValue(fn: (value: FilterValue) => string): this {
    this.formatChipFn = fn
    return this
  }

  toConfig(): CustomFilterConfig {
    return {
      kind: 'custom',
      key: this.keyName,
      label: resolveFilterText(this.labelValue),
      render: this.renderFn ?? (() => null),
      formatChipValue: this.formatChipFn,
    }
  }
}

export class TableTab {
  private readonly keyName: string
  private labelValue: FilterTextOrFn
  private iconComp?: Component
  private badgeValue?: string | number | (() => string | number)
  private filterKeyName?: string
  private filterVal?: FilterValue

  private constructor(key: string) {
    this.keyName = key
    this.labelValue = key
  }

  static make(key: string): TableTab {
    return new TableTab(key)
  }

  label(value: FilterTextOrFn): this {
    this.labelValue = value
    return this
  }

  icon(comp: Component): this {
    this.iconComp = comp
    return this
  }

  badge(value: string | number | (() => string | number)): this {
    this.badgeValue = value
    return this
  }

  filter(filterKey: string, value: FilterValue): this {
    this.filterKeyName = filterKey
    this.filterVal = value
    return this
  }

  toConfig(): TableTabConfig {
    const resolvedBadge =
      typeof this.badgeValue === 'function' ? this.badgeValue() : this.badgeValue
    return {
      key: this.keyName,
      label: resolveFilterText(this.labelValue),
      icon: this.iconComp,
      badge: resolvedBadge,
      filterKey: this.filterKeyName,
      value: this.filterVal,
    }
  }
}

export function resolveFilters(inputs: readonly TableFilterInput[] = []): TableFilterConfig[] {
  return inputs.map((item) => ('toConfig' in item ? item.toConfig() : item))
}

export function resolveTabs(inputs: readonly TableTabInput[] = []): TableTabConfig[] {
  return inputs.map((item) => ('toConfig' in item ? item.toConfig() : item))
}
