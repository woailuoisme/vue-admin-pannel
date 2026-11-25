import { z } from 'zod'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'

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
  name: z.string().trim().min(1, '分类名称不能为空').max(60, '最多 60 个字符'),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug 不能为空')
    .regex(/^[a-z0-9-]+$/, '仅支持小写字母、数字和短横线'),
  parentId: z.string().nullable(),
  description: z.string().max(240, '最多 240 个字符'),
  sortOrder: z.number().int().min(0, '排序值不能为负').max(9999),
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
