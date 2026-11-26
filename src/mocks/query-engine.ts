import type { PaginatedResponse } from '@/lib/api-types'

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

type FilterOperator = '>' | '>=' | '<' | '<=' | '<>' | '==' | '^=' | '$=' | '!~' | 'isNull:' | '='

function parseOperator(raw: string): {
  op: FilterOperator
  operand: string
} {
  for (const prefix of ['isNull:', '>=', '<=', '<>', '==', '^=', '$=', '!~', '>', '<'] as const) {
    if (raw.startsWith(prefix)) {
      return { op: prefix, operand: raw.slice(prefix.length) }
    }
  }
  return { op: '=', operand: raw }
}

function compareValues(left: unknown, right: string, fieldType: FilterFieldType): number {
  if (fieldType === 'number') {
    return Number(left) - Number(right)
  }
  if (fieldType === 'date') {
    return new Date(String(left)).getTime() - new Date(right).getTime()
  }
  return String(left ?? '').localeCompare(right)
}

function matchesSingleCondition(
  recordValue: unknown,
  rawCondition: string,
  fieldType: FilterFieldType,
): boolean {
  const { op, operand } = parseOperator(rawCondition)

  if (op === 'isNull:') {
    const expectNull = parseFilterBoolean(operand)
    if (expectNull === null) {
      throw new QueryBadRequestError(`Invalid isNull filter value: "${operand}"`)
    }
    const isNull = recordValue === null || recordValue === undefined || recordValue === ''
    return expectNull ? isNull : !isNull
  }

  if (fieldType === 'boolean') {
    const expected = parseFilterBoolean(operand)
    if (expected === null) {
      throw new QueryBadRequestError(`Invalid boolean filter value: "${operand}"`)
    }
    return op === '<>' ? Boolean(recordValue) !== expected : Boolean(recordValue) === expected
  }

  if (op === '=') {
    if (fieldType === 'text') {
      return String(recordValue ?? '')
        .toLowerCase()
        .includes(operand.toLowerCase())
    }
    if (fieldType === 'number' || fieldType === 'date') {
      return recordValue != null && compareValues(recordValue, operand, fieldType) === 0
    }
    return String(recordValue ?? '') === operand
  }

  if (op === '==') {
    if (fieldType === 'text') {
      return String(recordValue ?? '').toLowerCase() === operand.toLowerCase()
    }
    if (fieldType === 'number' || fieldType === 'date') {
      return recordValue != null && compareValues(recordValue, operand, fieldType) === 0
    }
    return String(recordValue ?? '') === operand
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

  if (op === '!~') {
    return !String(recordValue ?? '')
      .toLowerCase()
      .includes(operand.toLowerCase())
  }

  if (op === '<>') {
    if (fieldType === 'text') {
      return !String(recordValue ?? '')
        .toLowerCase()
        .includes(operand.toLowerCase())
    }
    if (fieldType === 'exact') {
      return String(recordValue ?? '') !== operand
    }
    if (recordValue == null) {
      return true
    }
    return compareValues(recordValue, operand, fieldType) !== 0
  }

  if (recordValue == null) {
    return false
  }

  const diff = compareValues(recordValue, operand, fieldType)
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

function applyFieldProjection<T extends Record<string, unknown>>(
  record: T,
  selectedFields: string[] | null,
): T {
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

export function executeQuery<T extends Record<string, unknown>>(
  records: readonly T[],
  url: URL,
  config: QueryEngineConfig<T>,
): PaginatedResponse<T> {
  const searchParams = url.searchParams

  // Validate include parameter against resource allowlist
  const includeParam = searchParams.get('include')
  if (includeParam) {
    const allowedIncludes = config.allowedIncludes ?? []
    const requestedIncludes = includeParam
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
    for (const rel of requestedIncludes) {
      if (!allowedIncludes.includes(rel)) {
        throw new QueryBadRequestError(`Include relation "${rel}" is not allowed.`)
      }
    }
  }

  // 1. Parse & validate filter[...] parameters
  const filters: Array<{ field: string; type: FilterFieldType; orValues: string[] }> = []
  for (const [key, value] of searchParams.entries()) {
    const match = /^filter\[([^\]]+)\]$/.exec(key)
    if (!match) {
      continue
    }
    const field = match[1]
    if (!field || !(field in config.filterableFields)) {
      throw new QueryBadRequestError(`Filter field "${field}" is not allowed.`)
    }
    if (!value) {
      continue
    }
    const fieldType = config.filterableFields[field as keyof T & string]!
    filters.push({
      field,
      type: fieldType,
      orValues: value.split(',').filter(Boolean),
    })
  }

  // 2. Parse & validate sort parameter
  const rawSort = searchParams.get('sort') || config.defaultSort
  const sortSpecs = rawSort
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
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
  const sorted = filtered.toSorted((a, b) => {
    for (const spec of sortSpecs) {
      const av = a[spec.field]
      const bv = b[spec.field]
      let cmp = 0
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv
      } else if (typeof av === 'boolean' && typeof bv === 'boolean') {
        cmp = Number(av) - Number(bv)
      } else {
        cmp = String(av ?? '').localeCompare(String(bv ?? ''))
      }
      if (cmp !== 0) {
        return spec.desc ? -cmp : cmp
      }
    }
    return String(a.id ?? '').localeCompare(String(b.id ?? ''))
  })

  // 6. Offset pagination
  const rawPage = Number(searchParams.get('page') ?? 1)
  const rawPageSize = Number(searchParams.get('pageSize') ?? 20)
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(Math.max(Math.floor(rawPageSize), 1), 100)
      : 20

  const total = sorted.length
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize)
  const offset = (page - 1) * pageSize
  const paged = sorted.slice(offset, offset + pageSize)

  // 7. Sparse fieldset
  const fieldsParam = searchParams.get(`fields[${config.resourceName}]`)
  const selectedFields = fieldsParam
    ? fieldsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : null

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
