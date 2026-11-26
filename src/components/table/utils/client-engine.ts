import { isFilterAndGroup, type FilterValue, type PaginatedResponse } from '@/lib/api-types'
import type { SortingState } from '@tanstack/vue-table'

function parseClientOperator(raw: string): {
  op: '>' | '>=' | '<' | '<=' | '<>' | '==' | '^=' | '$=' | '!~' | 'isNull:' | '='
  operand: string
} {
  for (const prefix of ['isNull:', '>=', '<=', '<>', '==', '^=', '$=', '!~', '>', '<'] as const) {
    if (raw.startsWith(prefix)) {
      return { op: prefix, operand: raw.slice(prefix.length) }
    }
  }
  return { op: '=', operand: raw }
}

function matchesClientCondition(recordValue: unknown, rawCondition: string): boolean {
  const { op, operand } = parseClientOperator(rawCondition)

  if (op === 'isNull:') {
    const expectNull = operand === 'true' || operand === '1'
    const isNull = recordValue === null || recordValue === undefined || recordValue === ''
    return expectNull ? isNull : !isNull
  }

  if (typeof recordValue === 'boolean') {
    const expected = operand === 'true' || operand === '1'
    return op === '<>' ? recordValue !== expected : recordValue === expected
  }

  if (op === '=') {
    if (typeof recordValue === 'number') {
      return recordValue === Number(operand)
    }
    return String(recordValue ?? '')
      .toLowerCase()
      .includes(operand.toLowerCase())
  }

  if (op === '==') {
    return String(recordValue ?? '').toLowerCase() === operand.toLowerCase()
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
    if (typeof recordValue === 'number') {
      return recordValue !== Number(operand)
    }
    return String(recordValue ?? '') !== operand
  }

  if (recordValue == null) {
    return false
  }

  const diff =
    typeof recordValue === 'number'
      ? recordValue - Number(operand)
      : new Date(String(recordValue)).getTime() - new Date(operand).getTime()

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

export function executeClientQuery<TData extends object>(
  records: readonly TData[],
  options: {
    page: number
    pageSize: number
    search?: string
    searchFields?: readonly (keyof TData & string)[]
    sorting?: SortingState
    filters?: Record<string, FilterValue>
  },
): PaginatedResponse<TData> {
  const keyword = options.search?.trim().toLowerCase() ?? ''
  const filterEntries = Object.entries(options.filters ?? {})

  const filtered = records.filter((row) => {
    const record = row as Record<string, unknown>

    if (keyword) {
      const fields = options.searchFields?.length ? options.searchFields : Object.keys(record)
      const hit = fields.some((field) =>
        String(record[field] ?? '')
          .toLowerCase()
          .includes(keyword),
      )
      if (!hit) return false
    }

    for (const [key, rawValue] of filterEntries) {
      if (rawValue === undefined || rawValue === null || rawValue === '') {
        continue
      }
      const recordValue = record[key]
      if (isFilterAndGroup(rawValue)) {
        const allOk = rawValue.and.every((cond) => matchesClientCondition(recordValue, cond))
        if (!allOk) return false
      } else if (Array.isArray(rawValue)) {
        if (rawValue.length === 0) continue
        const anyOk = rawValue.some((val) => matchesClientCondition(recordValue, String(val)))
        if (!anyOk) return false
      } else if (!matchesClientCondition(recordValue, String(rawValue))) {
        return false
      }
    }

    return true
  })

  const sorting = options.sorting ?? []
  const sorted =
    sorting.length === 0
      ? filtered
      : filtered.toSorted((a, b) => {
          const recA = a as Record<string, unknown>
          const recB = b as Record<string, unknown>
          for (const spec of sorting) {
            const av = recA[spec.id]
            const bv = recB[spec.id]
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
          return 0
        })

  const total = sorted.length
  const pageSize = Math.max(1, options.pageSize)
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize)
  const page = totalPages > 0 ? Math.min(Math.max(1, options.page), totalPages) : 1
  const start = (page - 1) * pageSize

  return {
    items: sorted.slice(start, start + pageSize),
    meta: {
      page,
      pageSize,
      total,
      totalPages,
    },
  }
}
