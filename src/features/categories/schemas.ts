import type { ComputedRef } from 'vue'
import { z } from 'zod'
import {
  Grid,
  NumberInput,
  SelectField,
  TextareaInput,
  TextInput,
  ToggleField,
  type FormSchemaInput,
} from '@/components/form'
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

export function buildCategoryFormSchema(
  availableParents: ComputedRef<readonly CategoryItem[]>,
): FormSchemaInput<CategoryFormValues>[] {
  return [
    Grid.make<CategoryFormValues>(2).schema([
      TextInput.make<CategoryFormValues>('name')
        .label(() => m.categories_form_name_label())
        .placeholder(() => m.categories_form_name_placeholder())
        .required(),
      TextInput.make<CategoryFormValues>('slug')
        .label(() => m.categories_form_slug_label())
        .placeholder(() => m.categories_form_slug_placeholder())
        .hint(() => m.categories_form_slug_hint())
        .required(),
      SelectField.make<CategoryFormValues, string | null>('parentId')
        .label(() => m.categories_form_parent_label())
        .options(() => [
          { label: m.categories_form_root_option(), value: NO_PARENT_VALUE },
          ...availableParents.value.map((cat) => ({
            label: cat.name,
            value: cat.id,
          })),
        ]),
      NumberInput.make<CategoryFormValues>('sortOrder')
        .label(() => m.categories_form_sort_label())
        .min(0)
        .max(9999)
        .step(1),
      TextareaInput.make<CategoryFormValues>('description')
        .label(() => m.categories_form_desc_label())
        .placeholder(() => m.categories_form_desc_placeholder())
        .rows(3)
        .columnSpan('full'),
      ToggleField.make<CategoryFormValues>('isActive')
        .label(() => m.categories_form_active_label())
        .description(() => m.categories_form_active_hint())
        .columnSpan('full'),
    ]),
  ]
}
