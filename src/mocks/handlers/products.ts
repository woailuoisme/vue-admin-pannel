import { http } from 'msw'
import { z } from 'zod'
import { categoriesCollection, productsCollection } from '../db'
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

const createProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, 'SKU 至少 2 个字符')
    .max(40)
    .regex(/^[A-Z0-9-]+$/, 'SKU 仅允许大写字母、数字与短横线'),
  name: z.string().trim().min(1, '产品名称不能为空').max(100),
  categoryId: z.string().min(1, '请选择产品分类'),
  priceCents: z.number().int('价格必须为整数分').nonnegative('价格不能为负数'),
  stock: z.number().int('库存必须为整数').nonnegative('库存不能为负数'),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  description: z.string().max(500).nullable().optional(),
})

const patchProductSchema = createProductSchema.partial()

export const productHandlers = [
  http.get('/v1/products', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    try {
      const categories = new Map(categoriesCollection.all().map((c) => [c.id, c.name]))
      const enriched = productsCollection.all().map((p) =>
        Object.assign({}, p, {
          categoryName: categories.get(p.categoryId) ?? '未分类',
        }),
      )

      const result = executeQuery(enriched, new URL(request.url), {
        resourceName: 'products',
        filterableFields: {
          status: 'exact',
          categoryId: 'exact',
          priceCents: 'number',
          stock: 'number',
          sku: 'text',
          name: 'text',
          createdAt: 'date',
        },
        sortableFields: ['priceCents', 'stock', 'name', 'createdAt', 'updatedAt'],
        searchableFields: ['name', 'sku', 'description'],
        defaultSort: '-createdAt',
      })

      return jsonResponse(result, 200, request)
    } catch (error) {
      return handleQueryError(error, request)
    }
  }),

  http.get('/v1/products/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    const product = productsCollection.findFirst((q) => q.where({ id: String(params.id) }))
    if (!product) {
      return errorResponse(404, 'NOT_FOUND', '产品不存在', request)
    }
    const category = categoriesCollection.findFirst((q) => q.where({ id: product.categoryId }))
    return jsonResponse({ ...product, categoryName: category?.name ?? '未分类' }, 200, request)
  }),

  http.post('/v1/products', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const parsed = await parseBodyWithZod(request, createProductSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const duplicate = productsCollection.findFirst((q) => q.where({ sku: parsed.data.sku }))
      if (duplicate) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: `SKU "${parsed.data.sku}" 已存在` },
        }
      }

      const category = categoriesCollection.findFirst((q) =>
        q.where({ id: parsed.data.categoryId }),
      )
      if (!category) {
        return {
          status: 422,
          body: {
            code: 'VALIDATION_FAILED',
            message: 'Validation failed',
            errors: { categoryId: ['关联的产品分类不存在'] },
          },
        }
      }

      const now = new Date().toISOString()
      const created = await productsCollection.create({
        id: `prd_${crypto.randomUUID().slice(0, 8)}`,
        sku: parsed.data.sku,
        name: parsed.data.name,
        categoryId: parsed.data.categoryId,
        priceCents: parsed.data.priceCents,
        stock: parsed.data.stock,
        status: parsed.data.status,
        description: parsed.data.description ?? null,
        createdAt: now,
        updatedAt: now,
      })

      return { status: 201, body: created }
    })
  }),

  http.patch('/v1/products/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    const existing = productsCollection.findFirst((q) => q.where({ id }))
    if (!existing) {
      return errorResponse(404, 'NOT_FOUND', '产品不存在', request)
    }

    const parsed = await parseBodyWithZod(request, patchProductSchema)
    if (!parsed.ok) return parsed.response

    if (parsed.data.sku && parsed.data.sku !== existing.sku) {
      const duplicate = productsCollection.findFirst((q) => q.where({ sku: parsed.data.sku }))
      if (duplicate) {
        return errorResponse(409, 'CONFLICT', `SKU "${parsed.data.sku}" 已被其他产品使用`, request)
      }
    }

    if (parsed.data.categoryId) {
      const category = categoriesCollection.findFirst((q) =>
        q.where({ id: parsed.data.categoryId }),
      )
      if (!category) {
        return errorResponse(422, 'VALIDATION_FAILED', 'Validation failed', request, {
          categoryId: ['关联的产品分类不存在'],
        })
      }
    }

    const updated = await productsCollection.update((q) => q.where({ id }), {
      data(draft) {
        if (parsed.data.sku !== undefined) draft.sku = parsed.data.sku
        if (parsed.data.name !== undefined) draft.name = parsed.data.name
        if (parsed.data.categoryId !== undefined) draft.categoryId = parsed.data.categoryId
        if (parsed.data.priceCents !== undefined) draft.priceCents = parsed.data.priceCents
        if (parsed.data.stock !== undefined) draft.stock = parsed.data.stock
        if (parsed.data.status !== undefined) draft.status = parsed.data.status
        if ('description' in parsed.data) draft.description = parsed.data.description ?? null
        draft.updatedAt = new Date().toISOString()
      },
    })

    return jsonResponse(updated, 200, request)
  }),

  http.delete('/v1/products/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    return withIdempotency(request, auth.user.id, async () => {
      const existing = productsCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '产品不存在' },
        }
      }

      productsCollection.delete((q) => q.where({ id }))
      return { status: 204, body: null }
    })
  }),
]
