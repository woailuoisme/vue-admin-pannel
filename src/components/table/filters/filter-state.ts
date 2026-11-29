import { isFilterAndGroup, type FilterValue } from '@/lib/api-types'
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
  labelKey: string
  unary?: boolean
}

const OPERATORS_BY_TYPE: Record<QueryConstraintType, readonly QueryOperatorDef[]> = {
  text: [
    { op: '~', labelKey: 'table.queryBuilder.ops.contains' },
    { op: '==', labelKey: 'table.queryBuilder.ops.equals' },
    { op: '^=', labelKey: 'table.queryBuilder.ops.startsWith' },
    { op: '$=', labelKey: 'table.queryBuilder.ops.endsWith' },
    { op: '!~', labelKey: 'table.queryBuilder.ops.notContains' },
    { op: 'isNull:true', labelKey: 'table.queryBuilder.ops.isEmpty', unary: true },
    { op: 'isNull:false', labelKey: 'table.queryBuilder.ops.isNotEmpty', unary: true },
  ],
  number: [
    { op: '=', labelKey: 'table.queryBuilder.ops.equals' },
    { op: '>', labelKey: 'table.queryBuilder.ops.gt' },
    { op: '>=', labelKey: 'table.queryBuilder.ops.gte' },
    { op: '<', labelKey: 'table.queryBuilder.ops.lt' },
    { op: '<=', labelKey: 'table.queryBuilder.ops.lte' },
    { op: '<>', labelKey: 'table.queryBuilder.ops.notEquals' },
  ],
  date: [
    { op: '>=', labelKey: 'table.queryBuilder.ops.afterOrOn' },
    { op: '<=', labelKey: 'table.queryBuilder.ops.beforeOrOn' },
    { op: '=', labelKey: 'table.queryBuilder.ops.onDate' },
    { op: 'isNull:true', labelKey: 'table.queryBuilder.ops.isEmpty', unary: true },
    { op: 'isNull:false', labelKey: 'table.queryBuilder.ops.isNotEmpty', unary: true },
  ],
  select: [
    { op: '=', labelKey: 'table.queryBuilder.ops.equals' },
    { op: '<>', labelKey: 'table.queryBuilder.ops.notEquals' },
  ],
  boolean: [{ op: '=', labelKey: 'table.queryBuilder.ops.is' }],
}

export function getOperatorsForConstraint(type: QueryConstraintType): readonly QueryOperatorDef[] {
  return OPERATORS_BY_TYPE[type]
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

export function parseTernaryChoice(
  value: FilterValue,
  mode: 'boolean' | 'nullable' = 'boolean',
): TernaryChoice {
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

export function serializeTernaryChoice(
  choice: TernaryChoice,
  mode: 'boolean' | 'nullable' = 'boolean',
): FilterValue {
  if (choice === 'all') return undefined
  if (mode === 'nullable') {
    return choice === 'true' ? 'isNull:false' : 'isNull:true'
  }
  return choice === 'true' ? 'true' : 'false'
}

export function serializeQueryRule(
  rule: QueryBuilderRule,
  type: QueryConstraintType,
): string | undefined {
  if (rule.operator === 'isNull:true' || rule.operator === 'isNull:false') {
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

function parseRawConditionToRule(
  id: string,
  field: string,
  raw: string,
  type: QueryConstraintType,
): QueryBuilderRule {
  if (raw === 'isNull:true' || raw === 'isNull:false') {
    return { id, field, operator: raw, value: '' }
  }
  for (const prefix of ['>=', '<=', '<>', '==', '^=', '$=', '!~', '~', '>', '<'] as const) {
    if (raw.startsWith(prefix)) {
      return { id, field, operator: prefix, value: raw.slice(prefix.length) }
    }
  }
  return {
    id,
    field,
    operator: type === 'text' ? '~' : '=',
    value: raw,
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
    const items = isFilterAndGroup(rawVal)
      ? rawVal.and
      : Array.isArray(rawVal)
        ? rawVal.map(String)
        : [String(rawVal)]

    for (const item of items) {
      if (!item) continue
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

export function countFilterActiveItems(
  filter: TableFilterConfig,
  currentFilters: Record<string, FilterValue>,
): number {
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
