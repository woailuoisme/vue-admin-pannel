import { utc } from '@date-fns/utc'
import { format } from 'date-fns'
import { http } from 'msw'
import { z } from 'zod'
import { ORDER_TRANSITIONS } from '@/features/orders/status'
import { orderItemsCollection, ordersCollection, productsCollection, usersCollection } from '../db'
import {
  errorResponse,
  handleQueryError,
  jsonResponse,
  parseBodyWithZod,
  requireAdmin,
  requireAuth,
  withIdempotency,
} from '../middleware'
import { executeQuery } from '../query-engine'

const createOrderSchema = z.object({
  userId: z.string().min(1, '请选择下单客户'),
  shippingAddress: z.string().trim().min(5, '请填写完整的收货地址'),
  notes: z.string().max(300).nullable().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive('数量必须大于 0'),
      }),
    )
    .min(1, '订单至少包含一件商品'),
})

const patchOrderSchema = z.object({
  status: z.enum(['pending', 'paid', 'shipped', 'completed', 'cancelled']).optional(),
  shippingAddress: z.string().trim().min(5).optional(),
  notes: z.string().max(300).nullable().optional(),
})

function enrichOrderDetail(order: NonNullable<ReturnType<typeof ordersCollection.findFirst>>) {
  const customer = usersCollection.findFirst((q) => q.where({ id: order.userId }))
  const items = orderItemsCollection.findMany((q) => q.where({ orderId: order.id }))
  return {
    ...order,
    customer: customer ? { id: customer.id, name: customer.name, email: customer.email } : null,
    items,
  }
}

export const orderHandlers = [
  http.get('/v1/orders', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    try {
      const users = new Map(usersCollection.all().map((u) => [u.id, u]))
      const enriched = ordersCollection.all().map((o) => {
        const customer = users.get(o.userId)
        return Object.assign({}, o, {
          customerName: customer?.name ?? '未知客户',
          customerEmail: customer?.email ?? '',
        })
      })

      const result = executeQuery(enriched, new URL(request.url), {
        resourceName: 'orders',
        filterableFields: {
          status: 'exact',
          userId: 'exact',
          orderNo: 'text',
          customerName: 'text',
          notes: 'text',
          itemCount: 'number',
          totalCents: 'number',
          createdAt: 'date',
        },
        sortableFields: ['createdAt', 'updatedAt', 'totalCents', 'orderNo'],
        searchableFields: ['orderNo', 'customerName', 'customerEmail', 'shippingAddress'],
        defaultSort: '-createdAt',
      })

      return jsonResponse(result, 200, request)
    } catch (error) {
      return handleQueryError(error, request)
    }
  }),

  http.get('/v1/orders/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    const id = String(params.id)
    const order = ordersCollection.findFirst((q) => q.where({ id }))
    if (!order) {
      return errorResponse(404, 'NOT_FOUND', '订单不存在', request)
    }

    return jsonResponse(enrichOrderDetail(order), 200, request)
  }),

  http.post('/v1/orders', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const parsed = await parseBodyWithZod(request, createOrderSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const customer = usersCollection.findFirst((q) => q.where({ id: parsed.data.userId }))
      if (!customer) {
        return {
          status: 422,
          body: {
            code: 'VALIDATION_FAILED',
            message: 'Validation failed',
            errors: { userId: ['指定客户不存在'] },
          },
        }
      }

      let totalCents = 0
      let itemCount = 0
      const resolvedLines: Array<{
        productId: string
        productName: string
        sku: string
        unitPriceCents: number
        quantity: number
        subtotalCents: number
      }> = []

      for (const [idx, line] of parsed.data.items.entries()) {
        const product = productsCollection.findFirst((q) => q.where({ id: line.productId }))
        if (!product || product.status !== 'active') {
          const message = !product ? `商品 ${line.productId} 不存在` : `商品 ${product.name} 当前不可下单`
          return {
            status: 422,
            body: {
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              errors: {
                [`items.${idx}.productId`]: [message],
                items: [message],
              },
            },
          }
        }
        const subtotalCents = product.priceCents * line.quantity
        totalCents += subtotalCents
        itemCount += line.quantity
        resolvedLines.push({
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          unitPriceCents: product.priceCents,
          quantity: line.quantity,
          subtotalCents,
        })
      }

      const nowDate = new Date()
      const now = nowDate.toISOString()
      const suffix = String((parseInt(crypto.randomUUID().slice(0, 8), 16) % 900000) + 100000)
      const id = `900100200300${suffix}`
      const orderNo = `ORD-${format(nowDate, 'yyyyMMdd', { in: utc })}-${suffix}`

      const createdOrder = await ordersCollection.create({
        id,
        orderNo,
        userId: parsed.data.userId,
        status: 'pending',
        totalCents,
        itemCount,
        shippingAddress: parsed.data.shippingAddress,
        notes: parsed.data.notes ?? null,
        createdAt: now,
        updatedAt: now,
      })

      await Promise.all(
        resolvedLines.map((line, idx) =>
          orderItemsCollection.create({
            id: `oi_${id.slice(-6)}_${idx + 1}`,
            orderId: id,
            ...line,
          }),
        ),
      )

      return { status: 201, body: createdOrder }
    })
  }),

  http.patch('/v1/orders/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    const parsed = await parseBodyWithZod(request, patchOrderSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const existing = ordersCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '订单不存在' },
        }
      }
      if (parsed.data.status && parsed.data.status !== existing.status) {
        const allowed = ORDER_TRANSITIONS[existing.status].map((item) => item.target)
        if (!allowed.includes(parsed.data.status)) {
          return {
            status: 409,
            body: {
              code: 'CONFLICT',
              message: `订单状态无法从 "${existing.status}" 流转为 "${parsed.data.status}"`,
            },
          }
        }
      }

      const updated = await ordersCollection.update((q) => q.where({ id }), {
        data(draft) {
          if (parsed.data.status !== undefined) draft.status = parsed.data.status
          if (parsed.data.shippingAddress !== undefined) {
            draft.shippingAddress = parsed.data.shippingAddress
          }
          if ('notes' in parsed.data) draft.notes = parsed.data.notes ?? null
          draft.updatedAt = new Date().toISOString()
        },
      })

      return { status: 200, body: updated ? enrichOrderDetail(updated) : updated }
    })
  }),

  http.delete('/v1/orders/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    return withIdempotency(request, auth.user.id, async () => {
      const existing = ordersCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '订单不存在' },
        }
      }

      if (existing.status !== 'cancelled' && existing.status !== 'pending') {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: '仅待支付或已取消的订单允许删除' },
        }
      }

      orderItemsCollection.deleteMany((q) => q.where({ orderId: id }))
      ordersCollection.delete((q) => q.where({ id }))
      return { status: 204, body: null }
    })
  }),
]
