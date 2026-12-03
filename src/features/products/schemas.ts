import type { ComputedRef } from 'vue'
import { Archive, CheckCircle2, FileEdit, Sparkles } from '@lucide/vue'
import { z } from 'zod'
import {
  ComboboxField,
  NumberInput,
  Section,
  TextareaInput,
  TextInput,
  ToggleButtonsField,
  type FormSchemaInput,
} from '@/components/form'
import type { CategoryItem } from '@/features/categories/api'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { centsToDecimalString, decimalStringToCents } from '@/lib/format'
import { zMsg } from '@/lib/validation'
import { i18n } from '@/locales'
import type { ProductItem, ProductPayload, ProductStatus } from './api'

export const PRODUCT_STATUS_CATALOG = defineEnumCatalog<ProductStatus>([
  {
    value: 'active',
    label: () => i18n.global.t('products.status.active'),
    tabLabel: () => i18n.global.t('products.tabs.active'),
    variant: 'default',
    dot: 'success',
    color: 'success',
    icon: CheckCircle2,
  },
  {
    value: 'draft',
    label: () => i18n.global.t('products.status.draft'),
    tabLabel: () => i18n.global.t('products.tabs.draft'),
    variant: 'outline',
    dot: 'warning',
    color: 'warning',
    icon: FileEdit,
  },
  {
    value: 'archived',
    label: () => i18n.global.t('products.status.archived'),
    tabLabel: () => i18n.global.t('products.tabs.archived'),
    variant: 'secondary',
    dot: 'neutral',
    color: 'neutral',
    icon: Archive,
  },
])

export const productFormSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, zMsg('validation.skuMin'))
    .max(40, zMsg('validation.maxChars40'))
    .regex(/^[A-Z0-9-]+$/, zMsg('validation.skuFormat')),
  name: z.string().trim().min(1, zMsg('validation.productNameRequired')).max(100, zMsg('validation.maxChars100')),
  categoryId: z.string().min(1, zMsg('validation.categoryRequired')),
  priceYuan: z
    .string()
    .trim()
    .refine((val) => {
      const cents = decimalStringToCents(val)
      return Number.isFinite(cents) && cents >= 0
    }, zMsg('validation.priceInvalid')),
  stock: z.number().int(zMsg('validation.stockInt')).min(0, zMsg('validation.stockNonNegative')),
  status: z.enum(['draft', 'active', 'archived']),
  description: z.string().max(500, zMsg('validation.maxChars500')),
})

export type ProductFormValues = z.infer<typeof productFormSchema>

export function toProductFormValues(
  editing: ProductItem | null,
  categories: readonly CategoryItem[],
): ProductFormValues {
  return {
    sku: editing?.sku ?? '',
    name: editing?.name ?? '',
    categoryId: editing?.categoryId ?? categories[0]?.id ?? '',
    priceYuan: editing ? centsToDecimalString(editing.priceCents) : '99.00',
    stock: editing?.stock ?? 20,
    status: editing?.status ?? 'active',
    description: editing?.description ?? '',
  }
}

export function toProductPayload(values: ProductFormValues): ProductPayload {
  return {
    sku: values.sku.trim().toUpperCase(),
    name: values.name.trim(),
    categoryId: values.categoryId,
    priceCents: decimalStringToCents(values.priceYuan),
    stock: Number(values.stock),
    status: values.status,
    description: values.description.trim() || null,
  }
}

export function buildProductFormSchema(
  editing: ProductItem | null,
  t: (key: string) => string,
  categories: ComputedRef<readonly CategoryItem[]>,
): FormSchemaInput<ProductFormValues>[] {
  return [
    Section.make<ProductFormValues>(() => t('products.form.tabBasic'))
      .columns(2)
      .schema([
        TextInput.make<ProductFormValues>('sku')
          .label(() => t('products.form.skuLabel'))
          .placeholder(() => t('products.form.skuPlaceholder'))
          .uppercase()
          .required()
          .disabled(() => Boolean(editing))
          .suffixAction(
            editing
              ? undefined
              : {
                  icon: Sparkles,
                  tooltip: () => t('products.form.generateSku'),
                  onClick: ({ setValue }) => {
                    const suffix = String(Math.floor(1000 + Math.random() * 9000))
                    setValue(`PRD-${suffix}`)
                  },
                },
          ),
        ToggleButtonsField.make<ProductFormValues, ProductStatus>('status')
          .label(() => t('products.form.statusLabel'))
          .required()
          .options(() => PRODUCT_STATUS_CATALOG.toOptions())
          .colors(PRODUCT_STATUS_CATALOG.toColors()),
        TextInput.make<ProductFormValues>('name')
          .label(() => t('products.form.nameLabel'))
          .placeholder(() => t('products.form.namePlaceholder'))
          .required()
          .columnSpan('full'),
        ComboboxField.make<ProductFormValues, string>('categoryId')
          .label(() => t('products.form.categoryLabel'))
          .placeholder(() => t('products.form.categoryPlaceholder'))
          .emptyText(() => t('products.form.categoryEmpty'))
          .required()
          .columnSpan('full')
          .options(() => categories.value.map((cat) => ({ label: cat.name, value: cat.id }))),
        TextareaInput.make<ProductFormValues>('description')
          .label(() => t('products.form.descLabel'))
          .placeholder(() => t('products.form.descPlaceholder'))
          .rows(3)
          .maxRows(6)
          .autosize()
          .columnSpan('full'),
      ]),
    Section.make<ProductFormValues>(() => t('products.form.tabPricing'))
      .columns(2)
      .schema([
        TextInput.make<ProductFormValues>('priceYuan')
          .label(() => t('products.form.priceLabel'))
          .prefix('¥')
          .hint(() => t('products.form.priceHint'))
          .required(),
        NumberInput.make<ProductFormValues>('stock')
          .label(() => t('products.form.stockLabel'))
          .min(0)
          .step(1)
          .required(),
      ]),
  ]
}
