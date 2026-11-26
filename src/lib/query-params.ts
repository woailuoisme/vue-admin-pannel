import { isFilterAndGroup, type ListQueryParams } from './api-types'

export function buildQueryString(params?: ListQueryParams): string {
  if (!params) {
    return ''
  }

  const searchParams = new URLSearchParams()

  if (params.page != null) {
    searchParams.set('page', String(params.page))
  }

  if (params.pageSize != null) {
    searchParams.set('pageSize', String(params.pageSize))
  }

  const keyword = params.search?.trim()
  if (keyword) {
    searchParams.set('search', keyword)
  }

  if (params.sort) {
    const sortValue = typeof params.sort === 'string' ? params.sort : params.sort.join(',')
    if (sortValue) {
      searchParams.set('sort', sortValue)
    }
  }

  if (params.filter) {
    for (const [key, rawValue] of Object.entries(params.filter)) {
      if (rawValue === undefined || rawValue === null || rawValue === '') {
        continue
      }
      if (isFilterAndGroup(rawValue)) {
        for (const cond of rawValue.and) {
          if (cond) {
            searchParams.append(`filter[${key}]`, cond)
          }
        }
      } else if (Array.isArray(rawValue)) {
        if (rawValue.length === 0) {
          continue
        }
        searchParams.set(`filter[${key}]`, rawValue.join(','))
      } else {
        searchParams.set(`filter[${key}]`, String(rawValue))
      }
    }
  }

  if (params.include) {
    const includeValue =
      typeof params.include === 'string' ? params.include : params.include.join(',')
    if (includeValue) {
      searchParams.set('include', includeValue)
    }
  }

  if (params.fields) {
    for (const [resource, cols] of Object.entries(params.fields)) {
      if (cols.length > 0) {
        searchParams.set(`fields[${resource}]`, cols.join(','))
      }
    }
  }

  const serialized = searchParams.toString()
  return serialized ? `?${serialized}` : ''
}
