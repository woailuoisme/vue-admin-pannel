import { nextTick, watch, type Ref } from 'vue'
import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import { navigateSafely, tryUseRoute, tryUseRouter } from '@/router/navigation'
import type { SortingState } from '@tanstack/vue-table'
import { areFilterMapsEqual, hasFilterOperatorPrefix } from '../filters/filter-state'
import { compact } from 'es-toolkit/array'
import { isFilterAndGroup, type FilterValue } from '@/lib/api-types'

export interface UrlQuerySyncOptions {
  enabled?: boolean
  defaultPageSize: number
  defaultSort: SortingState
  defaultFilters?: Record<string, FilterValue>
  page: Ref<number>
  pageSize: Ref<number>
  search: Ref<string>
  sorting: Ref<SortingState>
  filters: Ref<Record<string, FilterValue>>
}

function stringifySort(sorting: SortingState): string {
  return sorting.map((s) => (s.desc ? `-${s.id}` : s.id)).join(',')
}

function parseSort(raw: string | undefined, fallback: SortingState): SortingState {
  if (!raw) {
    return [...fallback]
  }
  if (raw === 'none') {
    return []
  }
  const parsed = compact(raw.split(',').map((part) => part.trim())).map((part) => {
    const desc = part.startsWith('-')
    return { id: desc ? part.slice(1) : part, desc }
  })
  return parsed.length > 0 ? parsed : [...fallback]
}

function escapeCommaSegment(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll(',', '\\,')
}

function splitEscapedCommaSegments(raw: string): string[] {
  const parts: string[] = []
  let current = ''
  let escaping = false

  for (const ch of raw) {
    if (escaping) {
      current += ch
      escaping = false
    } else if (ch === '\\') {
      escaping = true
    } else if (ch === ',') {
      if (current) parts.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  if (escaping) {
    current += '\\'
  }
  if (current) {
    parts.push(current)
  }
  return parts
}

function parseFilterEntries(raw: string | (string | null)[]): FilterValue {
  if (Array.isArray(raw)) {
    const clean = raw.filter((item): item is string => typeof item === 'string' && item.length > 0)
    if (clean.length === 0) return undefined
    if (clean.length === 1) return parseSingleOrComma(clean[0]!)
    return { and: clean }
  }
  return parseSingleOrComma(raw)
}

function parseSingleOrComma(raw: string): FilterValue {
  if (!raw) return undefined
  if (hasFilterOperatorPrefix(raw)) {
    return raw
  }
  const parts = splitEscapedCommaSegments(raw)
  if (parts.length === 0) return undefined
  return parts.length === 1 ? parts[0]! : parts
}

function serializeFilterEntry(value: FilterValue): string | string[] | undefined {
  if (isFilterAndGroup(value)) {
    const clean = compact(value.and)
    if (clean.length === 0) return undefined
    return clean.length === 1 ? clean[0] : clean
  }
  if (Array.isArray(value)) {
    const clean = compact(value.map((item) => String(item)))
    return clean.length > 0 ? clean.map(escapeCommaSegment).join(',') : undefined
  }
  if (value === undefined || value === null || value === '') {
    return undefined
  }
  const str = String(value)
  if (hasFilterOperatorPrefix(str)) {
    return str
  }
  return escapeCommaSegment(str)
}

export function parseTableQuery(
  query: LocationQuery,
  defaults: {
    defaultPageSize: number
    defaultSort: SortingState
    defaultFilters?: Record<string, FilterValue>
  },
) {
  const rawPage = Number(Array.isArray(query.page) ? query.page[0] : query.page)
  const rawSize = Number(Array.isArray(query.pageSize) ? query.pageSize[0] : query.pageSize)
  const rawSearch = Array.isArray(query.search) ? query.search[0] : query.search
  const rawSort = Array.isArray(query.sort) ? query.sort[0] : query.sort

  const filters: Record<string, FilterValue> = { ...defaults.defaultFilters }
  for (const [key, val] of Object.entries(query)) {
    const match = /^filter\[([^\]]+)\]$/.exec(key)
    if (!match?.[1] || val == null) {
      continue
    }
    const parsed = parseFilterEntries(val)
    if (parsed !== undefined) {
      filters[match[1]] = parsed
    }
  }

  return {
    page: Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1,
    pageSize: Number.isFinite(rawSize) && rawSize >= 1 ? Math.min(Math.floor(rawSize), 100) : defaults.defaultPageSize,
    search: typeof rawSearch === 'string' ? rawSearch : '',
    sorting: parseSort(typeof rawSort === 'string' ? rawSort : undefined, defaults.defaultSort),
    filters,
  }
}

function isQueryValueEqual(a: LocationQueryRaw[string], b: LocationQuery[string] | undefined): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((val, idx) => val === b[idx])
  }
  return a === b
}

function areQueriesEqual(next: LocationQueryRaw, current: LocationQuery): boolean {
  const nextKeys = Object.keys(next)
  const currentKeys = Object.keys(current)
  if (nextKeys.length !== currentKeys.length) return false
  return nextKeys.every((key) => Object.hasOwn(current, key) && isQueryValueEqual(next[key], current[key]))
}

function areSortStatesEqual(a: SortingState, b: SortingState): boolean {
  return a.length === b.length && a.every((item, idx) => item.id === b[idx]?.id && item.desc === b[idx]?.desc)
}

export function useUrlQuerySync(options: UrlQuerySyncOptions): void {
  if (options.enabled === false) {
    return
  }

  const route = tryUseRoute()
  const router = tryUseRouter()
  if (!route || !router) {
    return
  }

  const initialPath = route.path
  const pendingSelfQueries: LocationQueryRaw[] = []

  const initial = parseTableQuery(route.query, {
    defaultPageSize: options.defaultPageSize,
    defaultSort: options.defaultSort,
    defaultFilters: options.defaultFilters,
  })
  options.page.value = initial.page
  options.pageSize.value = initial.pageSize
  options.search.value = initial.search
  options.sorting.value = initial.sorting
  options.filters.value = initial.filters

  const defaultSortStr = stringifySort(options.defaultSort)

  const { pause: pauseStateSync, resume: resumeStateSync } = watch(
    [options.page, options.pageSize, options.search, options.sorting, options.filters],
    () => {
      if (route.path !== initialPath) {
        return
      }

      const nextQuery: LocationQueryRaw = {}

      for (const [key, val] of Object.entries(route.query)) {
        if (
          key !== 'page' &&
          key !== 'pageSize' &&
          key !== 'search' &&
          key !== 'sort' &&
          !/^filter\[[^\]]+\]$/.test(key)
        ) {
          nextQuery[key] = val
        }
      }

      if (options.page.value > 1) {
        nextQuery.page = String(options.page.value)
      }
      if (options.pageSize.value !== options.defaultPageSize) {
        nextQuery.pageSize = String(options.pageSize.value)
      }
      const trimmedSearch = options.search.value.trim()
      if (trimmedSearch) {
        nextQuery.search = trimmedSearch
      }
      const currentSortStr = stringifySort(options.sorting.value)
      if (currentSortStr !== defaultSortStr) {
        nextQuery.sort = currentSortStr || 'none'
      }
      for (const [key, val] of Object.entries(options.filters.value)) {
        const serialized = serializeFilterEntry(val)
        if (serialized !== undefined) {
          nextQuery[`filter[${key}]`] = serialized
        }
      }

      if (!areQueriesEqual(nextQuery, route.query)) {
        pendingSelfQueries.push(nextQuery)
        void navigateSafely(router, { query: nextQuery }, undefined, '', { replace: true }).finally(() => {
          void nextTick(() => {
            const idx = pendingSelfQueries.indexOf(nextQuery)
            if (idx !== -1) {
              pendingSelfQueries.splice(idx, 1)
            }
          })
        })
      }
    },
  )

  watch(
    () => route.query,
    (nextRouteQuery) => {
      if (route.path !== initialPath) {
        return
      }
      if (pendingSelfQueries.length > 0) {
        const matchIdx = pendingSelfQueries.findIndex((q) => areQueriesEqual(q, nextRouteQuery))
        if (matchIdx !== -1) {
          pendingSelfQueries.splice(0, matchIdx + 1)
          return
        }
        // 新发起的自同步尚未落地时，忽略已被覆盖的中间过渡导航
        return
      }

      pauseStateSync()
      try {
        const parsed = parseTableQuery(nextRouteQuery, {
          defaultPageSize: options.defaultPageSize,
          defaultSort: options.defaultSort,
          defaultFilters: options.defaultFilters,
        })
        if (options.page.value !== parsed.page) {
          options.page.value = parsed.page
        }
        if (options.pageSize.value !== parsed.pageSize) {
          options.pageSize.value = parsed.pageSize
        }
        if (options.search.value.trim() !== parsed.search) {
          options.search.value = parsed.search
        }
        if (!areSortStatesEqual(options.sorting.value, parsed.sorting)) {
          options.sorting.value = parsed.sorting
        }
        if (!areFilterMapsEqual(options.filters.value, parsed.filters)) {
          options.filters.value = parsed.filters
        }
      } finally {
        void nextTick(() => {
          resumeStateSync()
        })
      }
    },
  )
}
