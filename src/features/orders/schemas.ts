import { z } from 'zod'
import type { ProductItem } from '@/features/products/api'
import type { UserItem } from '@/features/users/api'
import { createIntSchema, zMsg } from '@/lib/validation'
import { m } from '@/paraglide/messages'
import type { CreateOrderPayload } from './api'

export const createOrderSchema = z.object({
  userId: z.string().min(
    1,
    zMsg(() => m.validation_select_required()),
  ),
  items: z
    .array(
      z.object({
        productId: z.string().min(
          1,
          zMsg(() => m.validation_select_required()),
        ),
        quantity: createIntSchema()
          .min(
            1,
            zMsg(() => m.validation_min_value({ min: 1 })),
          )
          .max(
            999,
            zMsg(() => m.validation_max_value({ max: 999 })),
          ),
      }),
    )
    .min(
      1,
      zMsg(() => m.validation_items_min()),
    ),
  shippingAddress: z
    .string()
    .trim()
    .min(
      5,
      zMsg(() => m.validation_min_chars({ min: 5 })),
    ),
  notes: z.string().max(
    300,
    zMsg(() => m.validation_max_chars({ max: 300 })),
  ),
})

export type OrderCreateFormValues = z.infer<typeof createOrderSchema>

export function computeEstimatedTotalCents(
  lines: readonly Partial<OrderCreateFormValues['items'][number]>[] | undefined,
  products: readonly ProductItem[],
): number {
  if (!Array.isArray(lines)) return 0
  const priceMap = new Map(products.map((p) => [p.id, p.priceCents] as const))
  return lines.reduce((sum, line) => {
    const unit = line.productId ? (priceMap.get(line.productId) ?? 0) : 0
    return sum + unit * Math.max(0, Number(line.quantity) || 0)
  }, 0)
}

export function toOrderCreateFormValues(
  users: readonly UserItem[],
  products: readonly ProductItem[],
): OrderCreateFormValues {
  const firstActiveProduct = products[0]
  return {
    userId: users[0]?.id ?? '',
    items: [
      {
        productId: firstActiveProduct?.id ?? '',
        quantity: 1,
      },
    ],
    shippingAddress: '',
    notes: '',
  }
}

export function toCreateOrderPayload(values: OrderCreateFormValues): CreateOrderPayload {
  return {
    userId: values.userId,
    items: values.items.map((line) => ({
      productId: line.productId,
      quantity: Number(line.quantity),
    })),
    shippingAddress: values.shippingAddress.trim(),
    notes: values.notes.trim() || null,
  }
}
