import { http } from 'msw'
import { groupBy } from 'es-toolkit/array'
import { sumBy } from 'es-toolkit/math'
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
      return errorResponse(
        400,
        'BAD_REQUEST',
        'Invalid range parameter. Use 7d, 30d, or 90d.',
        request,
      )
    }

    const days = getRangeDays(rawRange)
    const nowMs = Date.now()
    const currentStartMs = nowMs - days * 86_400_000
    const prevStartMs = nowMs - days * 2 * 86_400_000

    const allOrders = ordersCollection.all()
    const allItems = orderItemsCollection.all()
    const allProducts = productsCollection.all()
    const allCategories = categoriesCollection.all()
    const allUsers = usersCollection.all()

    const currentOrders = allOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime()
      return ts >= currentStartMs && o.status !== 'cancelled'
    })
    const prevOrders = allOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime()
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
    const stepDays = days / bucketCount
    const trend = Array.from({ length: bucketCount }, (_, idx) => {
      const bucketEnd = nowMs - (bucketCount - 1 - idx) * stepDays * 86_400_000
      const bucketStart = bucketEnd - stepDays * 86_400_000
      const bucketOrders = currentOrders.filter((o) => {
        const ts = new Date(o.createdAt).getTime()
        return idx === 0
          ? ts >= bucketStart && ts <= bucketEnd
          : ts > bucketStart && ts <= bucketEnd
      })
      const labelDate = new Date(bucketEnd)
      const label = `${String(labelDate.getUTCMonth() + 1).padStart(2, '0')}/${String(labelDate.getUTCDate()).padStart(2, '0')}`
      return {
        date: label,
        revenueYuan: Number((bucketOrders.reduce((s, o) => s + o.totalCents, 0) / 100).toFixed(2)),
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
        revenueYuan: Number((sumBy(items, (item) => item.subtotalCents) / 100).toFixed(2)),
      }))
      .toSorted((a, b) => b.revenueYuan - a.revenueYuan)

    // Recent 5 orders
    const userMap = new Map(allUsers.map((u) => [u.id, u]))
    const recentOrders = allOrders
      .toSorted((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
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
