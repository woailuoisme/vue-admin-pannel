import { z } from 'zod'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { decimalStringToCents } from '@/lib/format'
import { http } from '@/lib/http'

export type ProductStatus = 'draft' | 'active' | 'archived'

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

export const productFormSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, 'SKU 至少 2 个字符')
    .max(40)
    .regex(/^[A-Z0-9-]+$/, 'SKU 仅允许大写字母、数字和短横线'),
  name: z.string().trim().min(1, '产品名称不能为空').max(100),
  categoryId: z.string().min(1, '请选择所属分类'),
  priceYuan: z
    .string()
    .trim()
    .refine((val) => {
      const cents = decimalStringToCents(val)
      return Number.isFinite(cents) && cents >= 0
    }, '请输入合法金额（最多两位小数）'),
  stock: z.number().int('库存须为整数').min(0, '库存不能为负'),
  status: z.enum(['draft', 'active', 'archived']),
  description: z.string().max(500, '描述最多 500 个字符'),
})

export interface ProductPayload {
  sku: string
  name: string
  categoryId: string
  priceCents: number
  stock: number
  status: ProductStatus
  description: string | null
}

export const productsApi = {
  list(params: ListQueryParams, signal?: AbortSignal) {
    return http.get<PaginatedResponse<ProductItem>>('/products', { query: params, signal })
  },
  create(payload: ProductPayload) {
    return http.post<ProductItem>('/products', payload)
  },
  patch(vars: { id: string; data: Partial<ProductPayload> }) {
    return http.patch<ProductItem>(`/products/${vars.id}`, vars.data)
  },
  remove(id: string) {
    return http.delete(`/products/${id}`)
  },
}
