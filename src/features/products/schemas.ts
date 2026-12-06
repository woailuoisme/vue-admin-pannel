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
import { m } from '@/paraglide/messages'
import type { ProductItem, ProductPayload, ProductStatus } from './api'

export const PRODUCT_STATUS_CATALOG = defineEnumCatalog<ProductStatus>([
  {
    value: 'active',
    label: () => m.products_status_active(),
    tabLabel: () => m.products_tabs_active(),
    variant: 'default',
    dot: 'success',
    color: 'success',
    icon: CheckCircle2,
  },
  {
    value: 'draft',
    label: () => m.products_status_draft(),
    tabLabel: () => m.products_tabs_draft(),
    variant: 'outline',
    dot: 'warning',
    color: 'warning',
    icon: FileEdit,
  },
  {
    value: 'archived',
    label: () => m.products_status_archived(),
    tabLabel: () => m.products_tabs_archived(),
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
    .min(
      2,
      zMsg(() => m.validation_sku_min()),
    )
    .max(
      40,
      zMsg(() => m.validation_max_chars40()),
    )
    .regex(
      /^[A-Z0-9-]+$/,
      zMsg(() => m.validation_sku_format()),
    ),
  name: z
    .string()
    .trim()
    .min(
      1,
      zMsg(() => m.validation_product_name_required()),
    )
    .max(
      100,
      zMsg(() => m.validation_max_chars100()),
    ),
  categoryId: z.string().min(
    1,
    zMsg(() => m.validation_category_required()),
  ),
  priceYuan: z
    .string()
    .trim()
    .refine(
      (val) => {
        const cents = decimalStringToCents(val)
        return Number.isFinite(cents) && cents >= 0
      },
      zMsg(() => m.validation_price_invalid()),
    ),
  stock: z
    .number()
    .int(zMsg(() => m.validation_stock_int()))
    .min(
      0,
      zMsg(() => m.validation_stock_non_negative()),
    ),
  status: z.enum(['draft', 'active', 'archived']),
  description: z.string().max(
    500,
    zMsg(() => m.validation_max_chars500()),
  ),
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
  categories: ComputedRef<readonly CategoryItem[]>,
): FormSchemaInput<ProductFormValues>[] {
  return [
    Section.make<ProductFormValues>(() => m.products_form_tab_basic())
      .columns(2)
      .schema([
        TextInput.make<ProductFormValues>('sku')
          .label(() => m.products_form_sku_label())
          .placeholder(() => m.products_form_sku_placeholder())
          .uppercase()
          .required()
          .disabled(() => Boolean(editing))
          .suffixAction(
            editing
              ? undefined
              : {
                  icon: Sparkles,
                  tooltip: () => m.products_form_generate_sku(),
                  onClick: ({ setValue }) => {
                    const suffix = String(Math.floor(1000 + Math.random() * 9000))
                    setValue(`PRD-${suffix}`)
                  },
                },
          ),
        ToggleButtonsField.make<ProductFormValues, ProductStatus>('status')
          .label(() => m.products_form_status_label())
          .required()
          .options(() => PRODUCT_STATUS_CATALOG.toOptions())
          .colors(PRODUCT_STATUS_CATALOG.toColors()),
        TextInput.make<ProductFormValues>('name')
          .label(() => m.products_form_name_label())
          .placeholder(() => m.products_form_name_placeholder())
          .required()
          .columnSpan('full'),
        ComboboxField.make<ProductFormValues, string>('categoryId')
          .label(() => m.products_form_category_label())
          .placeholder(() => m.products_form_category_placeholder())
          .emptyText(() => m.products_form_category_empty())
          .required()
          .columnSpan('full')
          .options(() => categories.value.map((cat) => ({ label: cat.name, value: cat.id }))),
        TextareaInput.make<ProductFormValues>('description')
          .label(() => m.products_form_desc_label())
          .placeholder(() => m.products_form_desc_placeholder())
          .rows(3)
          .maxRows(6)
          .autosize()
          .columnSpan('full'),
      ]),
    Section.make<ProductFormValues>(() => m.products_form_tab_pricing())
      .columns(2)
      .schema([
        TextInput.make<ProductFormValues>('priceYuan')
          .label(() => m.products_form_price_label())
          .prefix('¥')
          .hint(() => m.products_form_price_hint())
          .required(),
        NumberInput.make<ProductFormValues>('stock')
          .label(() => m.products_form_stock_label())
          .min(0)
          .step(1)
          .required(),
      ]),
  ]
}
