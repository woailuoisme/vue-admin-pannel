export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  items: T[]
  meta: PaginationMeta
}

export interface FilterAndGroup {
  and: readonly string[]
}

export type FilterValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | FilterAndGroup
  | null
  | undefined

export function isFilterAndGroup(value: unknown): value is FilterAndGroup {
  return typeof value === 'object' && value !== null && 'and' in value && Array.isArray((value as FilterAndGroup).and)
}

export interface ListQueryParams {
  page?: number
  pageSize?: number
  search?: string
  sort?: string | readonly string[]
  filter?: Record<string, FilterValue>
  include?: string | readonly string[]
  fields?: Record<string, readonly string[]>
}

export interface ApiErrorPayload {
  code: string
  message: string
  errors?: Record<string, string[]>
}
