import { z } from 'zod'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { decimalStringToCents } from '@/lib/format'
import { http } from '@/lib/http'
import { i18n } from '@/locales'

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
    .min(2, { error: () => i18n.global.t('validation.skuMin') })
    .max(40)
    .regex(/^[A-Z0-9-]+$/, { error: () => i18n.global.t('validation.skuFormat') }),
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.productNameRequired') })
    .max(100),
  categoryId: z.string().min(1, { error: () => i18n.global.t('validation.categoryRequired') }),
  priceYuan: z
    .string()
    .trim()
    .refine(
      (val) => {
        const cents = decimalStringToCents(val)
        return Number.isFinite(cents) && cents >= 0
      },
      { error: () => i18n.global.t('validation.priceInvalid') },
    ),
  stock: z
    .number()
    .int({ error: () => i18n.global.t('validation.stockInt') })
    .min(0, { error: () => i18n.global.t('validation.stockNonNegative') }),
  status: z.enum(['draft', 'active', 'archived']),
  description: z.string().max(500, { error: () => i18n.global.t('validation.maxChars500') }),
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
