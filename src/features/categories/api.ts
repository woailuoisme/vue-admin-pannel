import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { createResourceKeys, createSelectQueryOptions, type SelectQueryInput } from '@/lib/query'

export interface CategoryItem {
  id: string
  name: string
  slug: string
  parentId: string | null
  parentName: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
  productCount: number
  createdAt: string
  updatedAt: string
}

export interface CategoryPayload {
  name: string
  slug: string
  parentId: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
}

export const categoriesKeys = createResourceKeys('categories')

export function fetchCategories(params: ListQueryParams, signal?: AbortSignal) {
  return http.get<PaginatedResponse<CategoryItem>>('/categories', {
    query: params,
    signal,
  })
}

export function createCategory(payload: CategoryPayload) {
  return http.post<CategoryItem>('/categories', payload)
}

export function updateCategory(id: string, patch: Partial<CategoryPayload>) {
  return http.patch<CategoryItem>(`/categories/${encodeURIComponent(id)}`, patch)
}

export function deleteCategory(id: string) {
  return http.delete(`/categories/${encodeURIComponent(id)}`)
}

export const categoriesQueries = {
  select: (options?: SelectQueryInput) => createSelectQueryOptions(categoriesKeys, fetchCategories, options),
}
