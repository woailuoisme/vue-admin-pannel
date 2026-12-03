import { compact } from 'es-toolkit/array'
import { clamp } from 'es-toolkit/math'
import type { PaginatedResponse } from '@/lib/api-types'
import { compareUtcDateFilter, parseUtcDateFilterBounds, type DateComparisonOperator } from '@/lib/date'
import { compareBySortKeys } from '@/lib/sort-comparator'

export type FilterFieldType = 'text' | 'exact' | 'boolean' | 'number' | 'date'

export interface QueryEngineConfig<T extends Record<string, unknown>> {
  resourceName: string
  filterableFields: Partial<Record<keyof T & string, FilterFieldType>>
  sortableFields: readonly (keyof T & string)[]
  searchableFields: readonly (keyof T & string)[]
  allowedIncludes?: readonly string[]
  defaultSort: string
}

export class QueryBadRequestError extends Error {
  readonly code = 'BAD_REQUEST'
}

function parseFilterBoolean(value: string): boolean | null {
  if (value === 'true' || value === '1') {
    return true
  }
  if (value === 'false' || value === '0') {
    return false
  }
  return null
}

type FilterOperator = '>' | '>=' | '<' | '<=' | '<>' | '==' | '^=' | '$=' | '!~' | '~' | 'isNull:' | '='

interface ParsedCondition {
  op: FilterOperator
  operand: string
}

function parseOperator(raw: string): ParsedCondition {
  if (raw.startsWith('\\') && raw.length > 1) {
    return { op: '=', operand: raw.slice(1) }
  }
  for (const prefix of ['isNull:', '>=', '<=', '<>', '==', '^=', '$=', '!~', '~', '>', '<'] as const) {
    if (raw.startsWith(prefix)) {
      return { op: prefix, operand: raw.slice(prefix.length) }
    }
  }
  return { op: '=', operand: raw }
}

function isDateComparisonOp(op: FilterOperator): op is DateComparisonOperator {
  return op === '=' || op === '==' || op === '<>' || op === '>' || op === '>=' || op === '<' || op === '<='
}

function parseNumericOperand(raw: string): number {
  const trimmed = raw.trim()
  const num = Number(trimmed)
  if (!trimmed || !Number.isFinite(num)) {
    throw new QueryBadRequestError(`Invalid numeric filter value: "${raw}"`)
  }
  return num
}

function validateCondition(cond: ParsedCondition, fieldType: FilterFieldType): void {
  if (cond.op === 'isNull:') {
    if (parseFilterBoolean(cond.operand) === null) {
      throw new QueryBadRequestError(`Invalid isNull filter value: "${cond.operand}"`)
    }
    return
  }
  if (fieldType === 'boolean') {
    if (parseFilterBoolean(cond.operand) === null) {
      throw new QueryBadRequestError(`Invalid boolean filter value: "${cond.operand}"`)
    }
    return
  }
  if (fieldType === 'number' && isDateComparisonOp(cond.op)) {
    parseNumericOperand(cond.operand)
    return
  }
  if (fieldType === 'date' && isDateComparisonOp(cond.op) && !parseUtcDateFilterBounds(cond.operand)) {
    throw new QueryBadRequestError(`Invalid date filter value: "${cond.operand}"`)
  }
}

function matchesSingleCondition(recordValue: unknown, cond: ParsedCondition, fieldType: FilterFieldType): boolean {
  const { op, operand } = cond

  if (op === 'isNull:') {
    const expectNull = parseFilterBoolean(operand)!
    const isNull = recordValue === null || recordValue === undefined || recordValue === ''
    return expectNull ? isNull : !isNull
  }

  if (fieldType === 'boolean') {
    const expected = parseFilterBoolean(operand)!
    return op === '<>' ? Boolean(recordValue) !== expected : Boolean(recordValue) === expected
  }

  if (op === '^=') {
    return String(recordValue ?? '')
      .toLowerCase()
      .startsWith(operand.toLowerCase())
  }

  if (op === '$=') {
    return String(recordValue ?? '')
      .toLowerCase()
      .endsWith(operand.toLowerCase())
  }

  if (op === '~') {
    return String(recordValue ?? '')
      .toLowerCase()
      .includes(operand.toLowerCase())
  }

  if (op === '!~') {
    return !String(recordValue ?? '')
      .toLowerCase()
      .includes(operand.toLowerCase())
  }

  if (fieldType === 'number') {
    const rightNum = parseNumericOperand(operand)
    const leftNum = recordValue == null || recordValue === '' ? Number.NaN : Number(recordValue)
    if (!Number.isFinite(leftNum)) {
      return op === '<>'
    }
    const diff = leftNum - rightNum
    switch (op) {
      case '=':
      case '==':
        return diff === 0
      case '<>':
        return diff !== 0
      case '>':
        return diff > 0
      case '>=':
        return diff >= 0
      case '<':
        return diff < 0
      case '<=':
        return diff <= 0
    }
  }

  if (fieldType === 'date') {
    if (!isDateComparisonOp(op)) return false
    const result = compareUtcDateFilter(recordValue, operand, op)
    if (!result.validOperand) {
      throw new QueryBadRequestError(`Invalid date filter value: "${operand}"`)
    }
    return result.matched
  }

  if (op === '=') {
    if (fieldType === 'text') {
      return String(recordValue ?? '')
        .toLowerCase()
        .includes(operand.toLowerCase())
    }
    return String(recordValue ?? '') === operand
  }

  if (op === '==') {
    if (fieldType === 'text') {
      return String(recordValue ?? '').toLowerCase() === operand.toLowerCase()
    }
    return String(recordValue ?? '') === operand
  }

  if (op === '<>') {
    if (fieldType === 'text') {
      return String(recordValue ?? '').toLowerCase() !== operand.toLowerCase()
    }
    return String(recordValue ?? '') !== operand
  }

  if (recordValue == null) {
    return false
  }
  const diff = String(recordValue).localeCompare(operand)
  switch (op) {
    case '>':
      return diff > 0
    case '>=':
      return diff >= 0
    case '<':
      return diff < 0
    case '<=':
      return diff <= 0
  }
}

function applyFieldProjection<T extends Record<string, unknown>>(record: T, selectedFields: string[] | null): T {
  if (!selectedFields) {
    return record
  }
  const projected: Record<string, unknown> = {}
  for (const field of selectedFields) {
    if (field in record) {
      projected[field] = record[field]
    }
  }
  return projected as T
}

export function executeQueryUnpaged<T extends Record<string, unknown>>(
  records: readonly T[],
  url: URL,
  config: QueryEngineConfig<T>,
): T[] {
  const searchParams = url.searchParams

  // Validate include parameter against resource allowlist
  const includeParam = searchParams.get('include')
  if (includeParam) {
    const allowedIncludes = config.allowedIncludes ?? []
    const requestedIncludes = compact(includeParam.split(',').map((part) => part.trim()))
    for (const rel of requestedIncludes) {
      if (!allowedIncludes.includes(rel)) {
        throw new QueryBadRequestError(`Include relation "${rel}" is not allowed.`)
      }
    }
  }

  // 1. Parse & validate filter[...] parameters
  const filters: Array<{ field: string; type: FilterFieldType; orValues: ParsedCondition[] }> = []
  for (const [key, value] of searchParams.entries()) {
    const match = /^filter\[([^\]]+)\]$/.exec(key)
    if (!match) {
      continue
    }
    const field = match[1]
    if (!field || !(field in config.filterableFields)) {
      throw new QueryBadRequestError(`Filter field "${field}" is not allowed.`)
    }
    const rawValues = compact(value.split(','))
    if (rawValues.length === 0) {
      continue
    }
    const fieldType = config.filterableFields[field as keyof T & string]!
    const parsedConditions = rawValues.map((raw) => {
      const parsed = parseOperator(raw)
      validateCondition(parsed, fieldType)
      return parsed
    })
    filters.push({
      field,
      type: fieldType,
      orValues: parsedConditions,
    })
  }

  // 2. Parse & validate sort parameter
  const rawSort = searchParams.get('sort') || config.defaultSort
  const sortSpecs = compact(rawSort.split(',').map((part) => part.trim())).map((part) => {
    const desc = part.startsWith('-')
    const field = desc ? part.slice(1) : part
    if (!config.sortableFields.includes(field as keyof T & string)) {
      throw new QueryBadRequestError(`Sort field "${field}" is not allowed.`)
    }
    return { field, desc }
  })

  // 3. Global search
  const search = searchParams.get('search')?.trim().toLowerCase() ?? ''

  // 4. Filter records
  const filtered = records.filter((record) => {
    if (search) {
      const hit = config.searchableFields.some((field) =>
        String(record[field] ?? '')
          .toLowerCase()
          .includes(search),
      )
      if (!hit) {
        return false
      }
    }

    for (const f of filters) {
      const recordValue = record[f.field]
      const matchedOr = f.orValues.some((val) => matchesSingleCondition(recordValue, val, f.type))
      if (!matchedOr) {
        return false
      }
    }

    return true
  })

  // 5. Sort records deterministically
  const sortKeys = sortSpecs.map((spec) => ({ key: spec.field, desc: spec.desc }))
  return filtered.toSorted(
    (a, b) => compareBySortKeys(a, b, sortKeys) || String(a.id ?? '').localeCompare(String(b.id ?? '')),
  )
}

export function executeQuery<T extends Record<string, unknown>>(
  records: readonly T[],
  url: URL,
  config: QueryEngineConfig<T>,
): PaginatedResponse<T> {
  const searchParams = url.searchParams
  const sorted = executeQueryUnpaged(records, url, config)

  // 6. Offset pagination
  const rawPage = Number(searchParams.get('page') ?? 1)
  const rawPageSize = Number(searchParams.get('pageSize') ?? 20)
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
  const pageSize = Number.isFinite(rawPageSize) && rawPageSize >= 1 ? clamp(Math.floor(rawPageSize), 1, 100) : 20

  const total = sorted.length
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize)
  const offset = (page - 1) * pageSize
  const paged = sorted.slice(offset, offset + pageSize)

  // 7. Sparse fieldset
  const fieldsParam = searchParams.get(`fields[${config.resourceName}]`)
  const selectedFields = fieldsParam ? compact(fieldsParam.split(',').map((s) => s.trim())) : null

  return {
    items: paged.map((item) => applyFieldProjection(item, selectedFields)),
    meta: {
      page,
      pageSize,
      total,
      totalPages,
    },
  }
}
