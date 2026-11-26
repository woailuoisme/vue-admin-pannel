import { z } from 'zod'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { i18n } from '@/locales'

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

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.categoryNameRequired') })
    .max(60, { error: () => i18n.global.t('validation.maxChars60') }),
  slug: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.slugRequired') })
    .regex(/^[a-z0-9-]+$/, { error: () => i18n.global.t('validation.slugFormat') }),
  parentId: z.string().nullable(),
  description: z.string().max(240, { error: () => i18n.global.t('validation.maxChars240') }),
  sortOrder: z
    .number()
    .int()
    .min(0, { error: () => i18n.global.t('validation.sortNonNegative') })
    .max(9999),
  isActive: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categoryFormSchema>

export interface CategoryPayload {
  name: string
  slug: string
  parentId: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
}

export const categoriesApi = {
  list(params: ListQueryParams, signal?: AbortSignal) {
    return http.get<PaginatedResponse<CategoryItem>>('/categories', { query: params, signal })
  },
  create(payload: CategoryPayload) {
    return http.post<CategoryItem>('/categories', payload)
  },
  patch(vars: { id: string; data: Partial<CategoryPayload> }) {
    return http.patch<CategoryItem>(`/categories/${vars.id}`, vars.data)
  },
  remove(id: string) {
    return http.delete(`/categories/${id}`)
  },
}
