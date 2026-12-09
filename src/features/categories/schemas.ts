import { z } from 'zod'
import { zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'
import type { CategoryItem, CategoryPayload } from './api'

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(
      1,
      zMsg(() => m.validation_category_name_required()),
    )
    .max(
      60,
      zMsg(() => m.validation_max_chars60()),
    ),
  slug: z
    .string()
    .trim()
    .min(
      1,
      zMsg(() => m.validation_slug_required()),
    )
    .regex(
      /^[a-z0-9-]+$/,
      zMsg(() => m.validation_slug_format()),
    ),
  parentId: z.string().nullable(),
  description: z.string().max(
    240,
    zMsg(() => m.validation_max_chars240()),
  ),
  sortOrder: z
    .number()
    .int(zMsg(() => m.validation_sort_int()))
    .min(
      0,
      zMsg(() => m.validation_sort_non_negative()),
    )
    .max(
      9999,
      zMsg(() => m.validation_sort_max9999()),
    ),
  isActive: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categoryFormSchema>

export const NO_PARENT_VALUE = '__none__'

export function toCategoryFormValues(editing: CategoryItem | null): CategoryFormValues {
  return {
    name: editing?.name ?? '',
    slug: editing?.slug ?? '',
    parentId: editing?.parentId ?? NO_PARENT_VALUE,
    description: editing?.description ?? '',
    sortOrder: editing?.sortOrder ?? 10,
    isActive: editing?.isActive ?? true,
  }
}

export function toCategoryPayload(values: CategoryFormValues): CategoryPayload {
  return {
    name: values.name.trim(),
    slug: values.slug.trim(),
    parentId: !values.parentId || values.parentId === NO_PARENT_VALUE ? null : values.parentId,
    description: values.description.trim() || null,
    sortOrder: Number(values.sortOrder),
    isActive: values.isActive,
  }
}
