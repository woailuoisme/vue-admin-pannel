import { z } from 'zod'
import type { CategoryItem } from '@/features/categories/api'
import { centsToDecimalString, decimalStringToCents } from '@/lib/format'
import { zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'
import type { ProductItem, ProductPayload } from './api'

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
