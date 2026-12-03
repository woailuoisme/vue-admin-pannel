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
import type { CategoryItem, CategoryPayload } from './api'

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, zMsg('validation.categoryNameRequired')).max(60, zMsg('validation.maxChars60')),
  slug: z
    .string()
    .trim()
    .min(1, zMsg('validation.slugRequired'))
    .regex(/^[a-z0-9-]+$/, zMsg('validation.slugFormat')),
  parentId: z.string().nullable(),
  description: z.string().max(240, zMsg('validation.maxChars240')),
  sortOrder: z
    .number()
    .int(zMsg('validation.sortInt'))
    .min(0, zMsg('validation.sortNonNegative'))
    .max(9999, zMsg('validation.sortMax9999')),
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
  t: (key: string) => string,
  availableParents: ComputedRef<readonly CategoryItem[]>,
): FormSchemaInput<CategoryFormValues>[] {
  return [
    Grid.make<CategoryFormValues>(2).schema([
      TextInput.make<CategoryFormValues>('name')
        .label(() => t('categories.form.nameLabel'))
        .placeholder(() => t('categories.form.namePlaceholder'))
        .required(),
      TextInput.make<CategoryFormValues>('slug')
        .label(() => t('categories.form.slugLabel'))
        .placeholder(() => t('categories.form.slugPlaceholder'))
        .hint(() => t('categories.form.slugHint'))
        .required(),
      SelectField.make<CategoryFormValues, string | null>('parentId')
        .label(() => t('categories.form.parentLabel'))
        .options(() => [
          { label: t('categories.form.rootOption'), value: NO_PARENT_VALUE },
          ...availableParents.value.map((cat) => ({
            label: cat.name,
            value: cat.id,
          })),
        ]),
      NumberInput.make<CategoryFormValues>('sortOrder')
        .label(() => t('categories.form.sortLabel'))
        .min(0)
        .max(9999)
        .step(1),
      TextareaInput.make<CategoryFormValues>('description')
        .label(() => t('categories.form.descLabel'))
        .placeholder(() => t('categories.form.descPlaceholder'))
        .rows(3)
        .columnSpan('full'),
      ToggleField.make<CategoryFormValues>('isActive')
        .label(() => t('categories.form.activeLabel'))
        .description(() => t('categories.form.activeHint'))
        .columnSpan('full'),
    ]),
  ]
}
