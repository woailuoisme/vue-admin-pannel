import { toValue, type MaybeRefOrGetter } from 'vue'
import { queryOptions } from '@tanstack/vue-query'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { http } from '@/lib/http'
import { createResourceKeys } from '@/lib/query'
import type { OrderStatus } from './status'

export type { OrderStatus }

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

const baseOrderKeys = createResourceKeys('orders')

export const ordersKeys = {
  all: baseOrderKeys.all,
  lists: baseOrderKeys.lists,
  list: baseOrderKeys.list,
  detail: (id: string) => ['orders', 'detail', id] as const,
}

export function fetchOrders(params: ListQueryParams, signal?: AbortSignal) {
  return http.get<PaginatedResponse<OrderListItem>>('/orders', {
    query: params,
    signal,
  })
}

export function fetchOrder(id: string, signal?: AbortSignal) {
  return http.get<OrderDetail>(`/orders/${encodeURIComponent(id)}`, { signal })
}

export function createOrder(payload: CreateOrderPayload) {
  return http.post<OrderDetail>('/orders', payload)
}

export function patchOrder(id: string, patch: PatchOrderPayload) {
  return http.patch<OrderDetail>(`/orders/${encodeURIComponent(id)}`, patch)
}

export function deleteOrder(id: string) {
  return http.delete(`/orders/${encodeURIComponent(id)}`)
}

export const ordersQueries = {
  detail: (
    id: MaybeRefOrGetter<string | null | undefined>,
    extra?: { staleTime?: number; enabled?: MaybeRefOrGetter<boolean> },
  ) => {
    const resolvedId = toValue(id) ?? ''
    return queryOptions({
      queryKey: ordersKeys.detail(resolvedId),
      queryFn: ({ signal }) => fetchOrder(resolvedId, signal),
      enabled: () => Boolean(resolvedId) && (extra?.enabled === undefined || Boolean(toValue(extra.enabled))),
      ...(extra?.staleTime !== undefined ? { staleTime: extra.staleTime } : {}),
    })
  },
}
