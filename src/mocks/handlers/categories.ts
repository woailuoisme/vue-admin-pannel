import { http } from 'msw'
import { countBy } from 'es-toolkit/array'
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

const createCategorySchema = z.object({
  name: z.string().trim().min(1, '分类名称不能为空').max(60, '分类名称最多 60 个字符'),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug 不能为空')
    .regex(/^[a-z0-9-]+$/, 'Slug 仅支持小写字母、数字和短横线'),
  parentId: z.string().nullable().optional(),
  description: z.string().max(240, '描述最多 240 个字符').nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
})

const patchCategorySchema = z.object({
  name: z.string().trim().min(1, '分类名称不能为空').max(60).optional(),
  slug: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9-]+$/, 'Slug 仅支持小写字母、数字和短横线')
    .optional(),
  parentId: z.string().nullable().optional(),
  description: z.string().max(240).nullable().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
})

function enrichCategory(
  cat: ReturnType<typeof categoriesCollection.all>[number],
  catNames: Map<string, string>,
  productCounts: Record<string, number>,
) {
  return Object.assign({}, cat, {
    parentName: cat.parentId ? (catNames.get(cat.parentId) ?? null) : null,
    productCount: productCounts[cat.id] ?? 0,
  })
}

function enrichAllCategories() {
  const allCategories = categoriesCollection.all()
  const productCounts = countBy(productsCollection.all(), (product) => product.categoryId)
  const catNames = new Map(allCategories.map((c) => [c.id, c.name]))
  return allCategories.map((cat) => enrichCategory(cat, catNames, productCounts))
}

function enrichSingleCategory(cat: ReturnType<typeof categoriesCollection.all>[number]) {
  const catNames = new Map(categoriesCollection.all().map((c) => [c.id, c.name]))
  const productCounts = countBy(productsCollection.all(), (product) => product.categoryId)
  return enrichCategory(cat, catNames, productCounts)
}

function wouldCreateCycle(targetId: string, parentId: string): boolean {
  const byId = new Map(categoriesCollection.all().map((c) => [c.id, c.parentId]))
  const visited = new Set<string>([targetId])
  let cursor: string | null = parentId
  while (cursor) {
    if (visited.has(cursor)) return true
    visited.add(cursor)
    cursor = byId.get(cursor) ?? null
  }
  return false
}

export const categoryHandlers = [
  http.get('/v1/categories', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    try {
      const enriched = enrichAllCategories()

      const result = executeQuery(enriched, new URL(request.url), {
        resourceName: 'categories',
        filterableFields: {
          isActive: 'boolean',
          parentId: 'exact',
          productCount: 'number',
          name: 'text',
          slug: 'text',
        },
        sortableFields: ['sortOrder', 'name', 'createdAt', 'updatedAt', 'productCount'],
        searchableFields: ['name', 'slug', 'description'],
        defaultSort: 'sortOrder,name',
      })

      return jsonResponse(result, 200, request)
    } catch (error) {
      return handleQueryError(error, request)
    }
  }),

  http.get('/v1/categories/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    const category = categoriesCollection.findFirst((q) => q.where({ id: String(params.id) }))
    if (!category) {
      return errorResponse(404, 'NOT_FOUND', '分类不存在', request)
    }
    return jsonResponse(enrichSingleCategory(category), 200, request)
  }),

  http.post('/v1/categories', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const parsed = await parseBodyWithZod(request, createCategorySchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const { slug, parentId } = parsed.data
      const duplicate = categoriesCollection.findFirst((q) => q.where({ slug }))
      if (duplicate) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: `Slug "${slug}" 已存在` },
        }
      }

      if (parentId) {
        const parent = categoriesCollection.findFirst((q) => q.where({ id: parentId }))
        if (!parent) {
          return {
            status: 422,
            body: {
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              errors: { parentId: ['指定的父级分类不存在'] },
            },
          }
        }
      }

      const now = new Date().toISOString()
      const created = await categoriesCollection.create({
        id: `cat_${crypto.randomUUID().slice(0, 8)}`,
        name: parsed.data.name,
        slug: parsed.data.slug,
        parentId: parsed.data.parentId ?? null,
        description: parsed.data.description ?? null,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
        createdAt: now,
        updatedAt: now,
      })

      return { status: 201, body: enrichSingleCategory(created) }
    })
  }),

  http.patch('/v1/categories/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    const parsed = await parseBodyWithZod(request, patchCategorySchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, auth.user.id, async () => {
      const existing = categoriesCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '分类不存在' },
        }
      }
      if (parsed.data.slug && parsed.data.slug !== existing.slug) {
        const duplicate = categoriesCollection.findFirst((q) => q.where({ slug: parsed.data.slug }))
        if (duplicate) {
          return {
            status: 409,
            body: { code: 'CONFLICT', message: `Slug "${parsed.data.slug}" 已被占用` },
          }
        }
      }

      const nextParentId = parsed.data.parentId
      if (nextParentId) {
        if (nextParentId === id || wouldCreateCycle(id, nextParentId)) {
          return {
            status: 422,
            body: {
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              errors: { parentId: ['不能形成循环父级分类引用'] },
            },
          }
        }
        const parentExists = categoriesCollection.findFirst((q) => q.where({ id: nextParentId }))
        if (!parentExists) {
          return {
            status: 422,
            body: {
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              errors: { parentId: ['父级分类不存在'] },
            },
          }
        }
      }

      const updated = await categoriesCollection.update((q) => q.where({ id }), {
        data(draft) {
          if (parsed.data.name !== undefined) draft.name = parsed.data.name
          if (parsed.data.slug !== undefined) draft.slug = parsed.data.slug
          if ('parentId' in parsed.data) draft.parentId = parsed.data.parentId ?? null
          if ('description' in parsed.data) draft.description = parsed.data.description ?? null
          if (parsed.data.sortOrder !== undefined) draft.sortOrder = parsed.data.sortOrder
          if (parsed.data.isActive !== undefined) draft.isActive = parsed.data.isActive
          draft.updatedAt = new Date().toISOString()
        },
      })

      return { status: 200, body: enrichSingleCategory(updated!) }
    })
  }),

  http.delete('/v1/categories/:id', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const id = String(params.id)
    return withIdempotency(request, auth.user.id, async () => {
      const existing = categoriesCollection.findFirst((q) => q.where({ id }))
      if (!existing) {
        return {
          status: 404,
          body: { code: 'NOT_FOUND', message: '分类不存在' },
        }
      }

      const hasChildren = categoriesCollection.findFirst((q) => q.where({ parentId: id }))
      if (hasChildren) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: '该分类下仍有子分类，请先迁移或删除子分类' },
        }
      }

      const hasProducts = productsCollection.findFirst((q) => q.where({ categoryId: id }))
      if (hasProducts) {
        return {
          status: 409,
          body: { code: 'CONFLICT', message: '该分类下仍有关联产品，请先迁移或删除产品' },
        }
      }

      categoriesCollection.delete((q) => q.where({ id }))
      return { status: 204, body: null }
    })
  }),
]
