import { isFilterAndGroup, type FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/reactive'
import { m } from '@/paraglide/messages'
import type {
  QueryBuilderConstraint,
  QueryBuilderRule,
  QueryConstraintType,
  SelectFilterConfig,
  TableFilterConfig,
  TernaryFilterConfig,
} from '../types'

export type TernaryChoice = 'all' | 'true' | 'false'

export interface QueryOperatorDef {
  op: string
  label: () => string
  unary?: boolean
}

const OPERATORS_BY_TYPE: Record<QueryConstraintType, readonly QueryOperatorDef[]> = {
  text: [
    { op: '~', label: () => m.table_query_builder_ops_contains() },
    { op: '==', label: () => m.table_query_builder_ops_equals() },
    { op: '^=', label: () => m.table_query_builder_ops_starts_with() },
    { op: '$=', label: () => m.table_query_builder_ops_ends_with() },
    { op: '!~', label: () => m.table_query_builder_ops_not_contains() },
    { op: 'isNull:true', label: () => m.table_query_builder_ops_is_empty(), unary: true },
    { op: 'isNull:false', label: () => m.table_query_builder_ops_is_not_empty(), unary: true },
  ],
  number: [
    { op: '=', label: () => m.table_query_builder_ops_equals() },
    { op: '>', label: () => m.table_query_builder_ops_gt() },
    { op: '>=', label: () => m.table_query_builder_ops_gte() },
    { op: '<', label: () => m.table_query_builder_ops_lt() },
    { op: '<=', label: () => m.table_query_builder_ops_lte() },
    { op: '<>', label: () => m.table_query_builder_ops_not_equals() },
  ],
  date: [
    { op: '>=', label: () => m.table_query_builder_ops_after_or_on() },
    { op: '<=', label: () => m.table_query_builder_ops_before_or_on() },
    { op: '=', label: () => m.table_query_builder_ops_on_date() },
    { op: 'isNull:true', label: () => m.table_query_builder_ops_is_empty(), unary: true },
    { op: 'isNull:false', label: () => m.table_query_builder_ops_is_not_empty(), unary: true },
  ],
  select: [
    { op: '=', label: () => m.table_query_builder_ops_equals() },
    { op: '<>', label: () => m.table_query_builder_ops_not_equals() },
  ],
  boolean: [{ op: '=', label: () => m.table_query_builder_ops_is() }],
}

export function getOperatorsForConstraint(type: QueryConstraintType): readonly QueryOperatorDef[] {
  return OPERATORS_BY_TYPE[type]
}

export function hasNonEmptyFilterValue(value: FilterValue): boolean {
  if (value === undefined || value === null) return false
  if (isFilterAndGroup(value)) {
    return value.and.some((item) => String(item).trim().length > 0)
  }
  if (Array.isArray(value)) {
    return value.some((item) => String(item).trim().length > 0)
  }
  return String(value).trim().length > 0
}

export function cloneFilterMap(source: Record<string, FilterValue>): Record<string, FilterValue> {
  const copy: Record<string, FilterValue> = {}
  for (const [k, v] of Object.entries(source)) {
    if (isFilterAndGroup(v)) {
      copy[k] = { and: [...v.and] }
    } else if (Array.isArray(v)) {
      copy[k] = [...v]
    } else {
      copy[k] = v
    }
  }
  return copy
}

export function normalizeFilterMap(filters?: Record<string, FilterValue>): Record<string, FilterValue> {
  if (!filters) return {}
  const normalized: Record<string, FilterValue> = {}
  for (const key of Object.keys(filters).toSorted()) {
    const value = filters[key]
    if (!hasNonEmptyFilterValue(value)) continue
    if (isFilterAndGroup(value)) {
      normalized[key] = { and: value.and.filter((item) => String(item).trim().length > 0) }
    } else if (Array.isArray(value)) {
      normalized[key] = value.filter((item) => String(item).trim().length > 0) as FilterValue
    } else {
      normalized[key] = value
    }
  }
  return normalized
}

export function areFilterMapsEqual(a?: Record<string, FilterValue>, b?: Record<string, FilterValue>): boolean {
  return JSON.stringify(normalizeFilterMap(a)) === JSON.stringify(normalizeFilterMap(b))
}

export function parseTernaryChoice(value: FilterValue, mode: 'boolean' | 'nullable' = 'boolean'): TernaryChoice {
  const raw = Array.isArray(value) ? String(value[0] ?? '') : value == null ? '' : String(value)
  if (!raw) return 'all'
  if (mode === 'nullable') {
    if (raw === 'isNull:false') return 'true'
    if (raw === 'isNull:true') return 'false'
    return 'all'
  }
  if (raw === 'true' || raw === '1') return 'true'
  if (raw === 'false' || raw === '0') return 'false'
  return 'all'
}

export function serializeTernaryChoice(choice: TernaryChoice, mode: 'boolean' | 'nullable' = 'boolean'): FilterValue {
  if (choice === 'all') return undefined
  if (mode === 'nullable') {
    return choice === 'true' ? 'isNull:false' : 'isNull:true'
  }
  return choice === 'true' ? 'true' : 'false'
}

export function resolveTernaryLabels(filter: {
  mode?: 'boolean' | 'nullable'
  trueLabel?: string | (() => string)
  falseLabel?: string | (() => string)
}): { trueLabel: string; falseLabel: string } {
  const mode = filter.mode ?? 'boolean'
  return {
    trueLabel:
      resolveLabel(filter.trueLabel) || (mode === 'nullable' ? m.table_ternary_present() : m.table_ternary_yes()),
    falseLabel:
      resolveLabel(filter.falseLabel) || (mode === 'nullable' ? m.table_ternary_blank() : m.table_ternary_no()),
  }
}

export function isUnaryQueryOperator(op: string): boolean {
  return op === 'isNull:true' || op === 'isNull:false'
}

export function unwrapFilterValues(rawVal: FilterValue): string[] {
  if (rawVal === undefined || rawVal === null || rawVal === '') return []
  return (isFilterAndGroup(rawVal) ? rawVal.and : Array.isArray(rawVal) ? rawVal.map(String) : [String(rawVal)]).filter(
    Boolean,
  )
}

export function serializeQueryRule(rule: QueryBuilderRule, type: QueryConstraintType): string | undefined {
  if (isUnaryQueryOperator(rule.operator)) {
    return rule.operator
  }
  const trimmed = rule.value.trim()
  if (!trimmed) return undefined
  if (rule.operator === '=') {
    return trimmed
  }
  if (type === 'text' && rule.operator === '~') {
    return `~${trimmed}`
  }
  return `${rule.operator}${trimmed}`
}

export const FILTER_OPERATOR_PREFIXES = ['isNull:', '>=', '<=', '<>', '==', '^=', '$=', '!~', '~', '>', '<'] as const

export type FilterConditionOperator = (typeof FILTER_OPERATOR_PREFIXES)[number] | '='

export function parseFilterCondition(raw: string): {
  op: FilterConditionOperator
  operand: string
} {
  if (raw.startsWith('\\')) {
    return { op: '=', operand: raw.slice(1) }
  }
  for (const prefix of FILTER_OPERATOR_PREFIXES) {
    if (raw.startsWith(prefix)) {
      return { op: prefix, operand: raw.slice(prefix.length) }
    }
  }
  return { op: '=', operand: raw }
}

export function hasFilterOperatorPrefix(raw: string): boolean {
  return FILTER_OPERATOR_PREFIXES.some((prefix) => raw.startsWith(prefix))
}

function parseRawConditionToRule(id: string, field: string, raw: string, type: QueryConstraintType): QueryBuilderRule {
  const { op, operand } = parseFilterCondition(raw)
  if (op === 'isNull:') {
    const operator: QueryBuilderRule['operator'] =
      operand === 'false' || operand === '0' ? 'isNull:false' : 'isNull:true'
    return { id, field, operator, value: '' }
  }
  if (op !== '=') {
    return { id, field, operator: op as QueryBuilderRule['operator'], value: operand }
  }
  return {
    id,
    field,
    operator: type === 'text' ? '~' : '=',
    value: operand,
  }
}

export function extractQueryBuilderRules(
  filters: Record<string, FilterValue>,
  constraints: readonly QueryBuilderConstraint[],
): QueryBuilderRule[] {
  const rules: QueryBuilderRule[] = []
  let seq = 0

  for (const constraint of constraints) {
    const rawVal = filters[constraint.field]
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      continue
    }
    const items = unwrapFilterValues(rawVal)
    for (const item of items) {
      seq += 1
      rules.push(parseRawConditionToRule(`qb-${seq}`, constraint.field, item, constraint.type))
    }
  }

  return rules
}

export function applyQueryBuilderRules(
  baseFilters: Record<string, FilterValue>,
  constraints: readonly QueryBuilderConstraint[],
  rules: readonly QueryBuilderRule[],
): Record<string, FilterValue> {
  const next = cloneFilterMap(baseFilters)
  const constraintMap = new Map(constraints.map((c) => [c.field, c]))

  for (const constraint of constraints) {
    delete next[constraint.field]
  }

  const grouped = new Map<string, string[]>()
  for (const rule of rules) {
    const constraint = constraintMap.get(rule.field)
    if (!constraint) continue
    const serialized = serializeQueryRule(rule, constraint.type)
    if (!serialized) continue
    const existing = grouped.get(rule.field) ?? []
    existing.push(serialized)
    grouped.set(rule.field, existing)
  }

  for (const [field, entries] of grouped.entries()) {
    if (entries.length === 1) {
      next[field] = entries[0]
    } else if (entries.length > 1) {
      next[field] = { and: entries }
    }
  }

  return next
}

export function countFilterActiveItems(filter: TableFilterConfig, currentFilters: Record<string, FilterValue>): number {
  if (filter.kind === 'query-builder') {
    let count = 0
    for (const c of filter.constraints) {
      const val = currentFilters[c.field]
      if (isFilterAndGroup(val)) {
        count += val.and.length
      } else if (Array.isArray(val)) {
        count += val.length
      } else if (val !== undefined && val !== null && val !== '') {
        count += 1
      }
    }
    return count
  }

  const val = currentFilters[filter.key]
  if (Array.isArray(val)) {
    return val.length
  }
  return val !== undefined && val !== null && val !== '' ? 1 : 0
}

export function isSelectFilter(filter: TableFilterConfig): filter is SelectFilterConfig {
  return filter.kind === undefined || filter.kind === 'select'
}

export function isTernaryFilter(filter: TableFilterConfig): filter is TernaryFilterConfig {
  return filter.kind === 'ternary'
}
