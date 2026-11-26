import { z } from 'zod'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { i18n } from '@/locales'

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled'

export interface OrderListItem {
  id: string
  orderNo: string
  userId: string
  customerName: string
  customerEmail: string
  status: OrderStatus
  totalCents: number
  itemCount: number
  shippingAddress: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderLineItem {
  id: string
  orderId: string
  productId: string
  productName: string
  sku: string
  unitPriceCents: number
  quantity: number
  subtotalCents: number
}

export interface OrderDetail extends Omit<OrderListItem, 'customerName' | 'customerEmail'> {
  customer: {
    id: string
    name: string
    email: string
  } | null
  items: OrderLineItem[]
}

export const createOrderSchema = z.object({
  userId: z.string().min(1, { error: () => i18n.global.t('validation.customerRequired') }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, { error: () => i18n.global.t('validation.productRequired') }),
        quantity: z
          .number()
          .int()
          .min(1, { error: () => i18n.global.t('validation.quantityMin') })
          .max(999),
      }),
    )
    .min(1, { error: () => i18n.global.t('validation.itemsMin') }),
  shippingAddress: z
    .string()
    .trim()
    .min(5, { error: () => i18n.global.t('validation.addressMin') }),
  notes: z.string().max(300, { error: () => i18n.global.t('validation.maxChars300') }),
})

export interface CreateOrderPayload {
  userId: string
  shippingAddress: string
  notes: string | null
  items: Array<{ productId: string; quantity: number }>
}

export interface PatchOrderPayload {
  status?: OrderStatus
  shippingAddress?: string
  notes?: string | null
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  pending: { variant: 'outline' },
  paid: { variant: 'secondary' },
  shipped: { variant: 'default' },
  completed: { variant: 'secondary' },
  cancelled: { variant: 'destructive' },
}

export const ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly { target: OrderStatus; variant: 'default' | 'destructive' | 'outline' }[]
> = {
  pending: [
    { target: 'paid', variant: 'default' },
    { target: 'cancelled', variant: 'destructive' },
  ],
  paid: [
    { target: 'shipped', variant: 'default' },
    { target: 'cancelled', variant: 'destructive' },
  ],
  shipped: [{ target: 'completed', variant: 'default' }],
  completed: [],
  cancelled: [],
}

export const ordersApi = {
  list(params: ListQueryParams, signal?: AbortSignal) {
    return http.get<PaginatedResponse<OrderListItem>>('/orders', { query: params, signal })
  },
  get(id: string, signal?: AbortSignal) {
    return http.get<OrderDetail>(`/orders/${id}`, { signal })
  },
  create(payload: CreateOrderPayload) {
    return http.post<OrderListItem>('/orders', payload)
  },
  patch(vars: { id: string; data: PatchOrderPayload }) {
    return http.patch<OrderListItem>(`/orders/${vars.id}`, vars.data)
  },
  remove(id: string) {
    return http.delete(`/orders/${id}`)
  },
}
