import type { OrderStatus } from '@/features/orders/status'
import { http } from '@/lib/http'
import { createResourceKeys } from '@/lib/query'

export type OverviewRange = '7d' | '30d' | '90d'

export interface OverviewTrendPoint {
  date: string
  revenueCents: number
  orders: number
}

export interface OverviewCategoryItem {
  category: string
  revenueCents: number
}

export interface OverviewRecentOrder {
  id: string
  orderNo: string
  customerName: string
  status: OrderStatus
  totalCents: number
  createdAt: string
}

export interface OverviewResponse {
  range: OverviewRange
  kpis: {
    revenueCents: number
    revenueDeltaPct: number
    orderCount: number
    ordersDeltaPct: number
    activeProducts: number
    totalProducts: number
    activeUsers: number
    totalUsers: number
  }
  trend: OverviewTrendPoint[]
  categoryDistribution: OverviewCategoryItem[]
  recentOrders: OverviewRecentOrder[]
}

const overviewBaseKeys = createResourceKeys('overview')

export const overviewKeys = {
  ...overviewBaseKeys,
  range: (range: OverviewRange) => [...overviewBaseKeys.all, range] as const,
}

export function fetchOverview(range: OverviewRange, signal?: AbortSignal) {
  return http.get<OverviewResponse>(`/overview?range=${range}`, { signal })
}
