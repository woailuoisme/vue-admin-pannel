import { http } from 'msw'
import { addMilliseconds, compareDesc, differenceInMilliseconds, format, subDays } from 'date-fns'
import { utc } from '@date-fns/utc'
import { groupBy } from 'es-toolkit/array'
import { sumBy } from 'es-toolkit/math'
import { parseSafeDate } from '@/lib/date'
import {
  categoriesCollection,
  orderItemsCollection,
  ordersCollection,
  productsCollection,
  usersCollection,
} from '../db'
import { errorResponse, jsonResponse, requireAuth } from '../middleware'

function getRangeDays(rawRange: string | null): 7 | 30 | 90 {
  if (rawRange === '7d') return 7
  if (rawRange === '90d') return 90
  return 30
}

export const overviewHandlers = [
  http.get('/v1/overview', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) {
      return auth
    }

    const url = new URL(request.url)
    const rawRange = url.searchParams.get('range')
    if (rawRange && rawRange !== '7d' && rawRange !== '30d' && rawRange !== '90d') {
      return errorResponse(400, 'BAD_REQUEST', 'Invalid range parameter. Use 7d, 30d, or 90d.', request)
    }

    const days = getRangeDays(rawRange)
    const now = new Date()
    const currentStart = subDays(now, days)
    const prevStart = subDays(now, days * 2)
    const currentStartMs = currentStart.getTime()
    const prevStartMs = prevStart.getTime()

    const allOrders = ordersCollection.all()
    const allItems = orderItemsCollection.all()
    const allProducts = productsCollection.all()
    const allCategories = categoriesCollection.all()
    const allUsers = usersCollection.all()

    const currentOrders = allOrders.filter((o) => {
      const ts = parseSafeDate(o.createdAt)?.getTime() ?? Number.NaN
      return ts >= currentStartMs && o.status !== 'cancelled'
    })
    const prevOrders = allOrders.filter((o) => {
      const ts = parseSafeDate(o.createdAt)?.getTime() ?? Number.NaN
      return ts >= prevStartMs && ts < currentStartMs && o.status !== 'cancelled'
    })

    const revenueCents = currentOrders.reduce((sum, o) => sum + o.totalCents, 0)
    const prevRevenueCents = prevOrders.reduce((sum, o) => sum + o.totalCents, 0)

    const revenueDeltaPct =
      prevRevenueCents > 0
        ? Math.round(((revenueCents - prevRevenueCents) / prevRevenueCents) * 1000) / 10
        : revenueCents > 0
          ? 100
          : 0
    const ordersDeltaPct =
      prevOrders.length > 0
        ? Math.round(((currentOrders.length - prevOrders.length) / prevOrders.length) * 1000) / 10
        : currentOrders.length > 0
          ? 100
          : 0

    const activeProducts = allProducts.filter((p) => p.status === 'active').length
    const activeUsers = allUsers.filter((u) => u.status === 'active').length

    // Daily trend series
    const bucketCount = days === 7 ? 7 : days === 30 ? 10 : 12
    const stepMs = differenceInMilliseconds(now, currentStart) / bucketCount
    const trend = Array.from({ length: bucketCount }, (_, idx) => {
      const bucketEnd = addMilliseconds(now, -Math.round((bucketCount - 1 - idx) * stepMs))
      const bucketStartMs = bucketEnd.getTime() - stepMs
      const bucketEndMs = bucketEnd.getTime()
      const bucketOrders = currentOrders.filter((o) => {
        const ts = parseSafeDate(o.createdAt)?.getTime() ?? Number.NaN
        return idx === 0 ? ts >= bucketStartMs && ts <= bucketEndMs : ts > bucketStartMs && ts <= bucketEndMs
      })
      const label = format(bucketEnd, 'MM/dd', { in: utc })
      return {
        date: label,
        revenueCents: bucketOrders.reduce((s, o) => s + o.totalCents, 0),
        orders: bucketOrders.length,
      }
    })

    // Category revenue breakdown
    const productMap = new Map(allProducts.map((p) => [p.id, p]))
    const categoryMap = new Map(allCategories.map((c) => [c.id, c]))
    const currentOrderIds = new Set(currentOrders.map((o) => o.id))

    const itemsByCategory = groupBy(
      allItems.filter((item) => currentOrderIds.has(item.orderId)),
      (item) => {
        const product = productMap.get(item.productId)
        return (product && categoryMap.get(product.categoryId)?.name) || '其他'
      },
    )

    const categoryDistribution = Object.entries(itemsByCategory)
      .map(([category, items]) => ({
        category,
        revenueCents: sumBy(items, (item) => item.subtotalCents),
      }))
      .toSorted((a, b) => b.revenueCents - a.revenueCents)

    // Recent 5 orders
    const userMap = new Map(allUsers.map((u) => [u.id, u]))
    const recentOrders = allOrders
      .toSorted((a, b) => compareDesc(parseSafeDate(a.createdAt) ?? 0, parseSafeDate(b.createdAt) ?? 0))
      .slice(0, 5)
      .map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        customerName: userMap.get(o.userId)?.name ?? '未知客户',
        status: o.status,
        totalCents: o.totalCents,
        createdAt: o.createdAt,
      }))

    return jsonResponse(
      {
        range: `${days}d`,
        kpis: {
          revenueCents,
          revenueDeltaPct,
          orderCount: currentOrders.length,
          ordersDeltaPct,
          activeProducts,
          totalProducts: allProducts.length,
          activeUsers,
          totalUsers: allUsers.length,
        },
        trend,
        categoryDistribution,
        recentOrders,
      },
      200,
      request,
    )
  }),
]
