import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { createResourceKeys, createSelectQueryOptions, type SelectQueryInput } from '@/lib/query'
import type { ProductStatus } from './status'

export type { ProductStatus }

export interface ProductItem {
  id: string
  sku: string
  name: string
  categoryId: string
  categoryName: string
  priceCents: number
  stock: number
  status: ProductStatus
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface ProductPayload {
  sku: string
  name: string
  categoryId: string
  priceCents: number
  stock: number
  status: ProductStatus
  description: string | null
}

export const productsKeys = createResourceKeys('products')

export function fetchProducts(params: ListQueryParams, signal?: AbortSignal) {
  return http.get<PaginatedResponse<ProductItem>>('/products', {
    query: params,
    signal,
  })
}

export function createProduct(payload: ProductPayload) {
  return http.post<ProductItem>('/products', payload)
}

export function updateProduct(id: string, patch: Partial<ProductPayload>) {
  return http.patch<ProductItem>(`/products/${encodeURIComponent(id)}`, patch)
}

export function deleteProduct(id: string) {
  return http.delete(`/products/${encodeURIComponent(id)}`)
}

export const productsQueries = {
  select: (options?: SelectQueryInput) => createSelectQueryOptions(productsKeys, fetchProducts, options),
}
