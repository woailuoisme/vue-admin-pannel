import { stringifyQuery, type QueryObject } from 'ufo'
import { isFilterAndGroup, type ListQueryParams } from './api-types'

export function buildQueryString(params?: ListQueryParams): string {
  if (!params) {
    return ''
  }

  const query: QueryObject = {}

  if (params.page != null) {
    query.page = String(params.page)
  }

  if (params.pageSize != null) {
    query.pageSize = String(params.pageSize)
  }

  const keyword = params.search?.trim()
  if (keyword) {
    query.search = keyword
  }

  if (params.sort) {
    const sortValue = typeof params.sort === 'string' ? params.sort : params.sort.join(',')
    if (sortValue) {
      query.sort = sortValue
    }
  }

  if (params.filter) {
    for (const [key, rawValue] of Object.entries(params.filter)) {
      if (rawValue === undefined || rawValue === null || rawValue === '') {
        continue
      }
      if (isFilterAndGroup(rawValue)) {
        const conditions = rawValue.and.filter(Boolean)
        if (conditions.length > 0) {
          query[`filter[${key}]`] = conditions
        }
      } else if (Array.isArray(rawValue)) {
        if (rawValue.length > 0) {
          query[`filter[${key}]`] = rawValue.join(',')
        }
      } else {
        query[`filter[${key}]`] = String(rawValue)
      }
    }
  }

  if (params.include) {
    const includeValue = typeof params.include === 'string' ? params.include : params.include.join(',')
    if (includeValue) {
      query.include = includeValue
    }
  }

  if (params.fields) {
    for (const [resource, cols] of Object.entries(params.fields)) {
      if (cols.length > 0) {
        query[`fields[${resource}]`] = cols.join(',')
      }
    }
  }

  const serialized = stringifyQuery(query)
  return serialized ? `?${serialized}` : ''
}
