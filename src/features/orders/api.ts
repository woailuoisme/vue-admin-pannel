import { z } from 'zod'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'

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
  userId: z.string().min(1, '请选择客户'),
  productId: z.string().min(1, '请选择商品'),
  quantity: z.number().int().min(1, '数量至少为 1').max(999),
  shippingAddress: z.string().trim().min(5, '请填写详细收货地址'),
  notes: z.string().max(300, '备注最多 300 个字符'),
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
  { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  pending: { label: '待支付', variant: 'outline' },
  paid: { label: '已支付', variant: 'secondary' },
  shipped: { label: '已发货', variant: 'default' },
  completed: { label: '已完成', variant: 'secondary' },
  cancelled: { label: '已取消', variant: 'destructive' },
}

export const ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly { target: OrderStatus; label: string; variant: 'default' | 'destructive' | 'outline' }[]
> = {
  pending: [
    { target: 'paid', label: '确认收款', variant: 'default' },
    { target: 'cancelled', label: '取消订单', variant: 'destructive' },
  ],
  paid: [
    { target: 'shipped', label: '安排发货', variant: 'default' },
    { target: 'cancelled', label: '取消订单', variant: 'destructive' },
  ],
  shipped: [{ target: 'completed', label: '确认完成', variant: 'default' }],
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
