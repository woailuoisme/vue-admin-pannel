import { http } from 'msw'
import { z } from 'zod'
import { errorResponse, handleQueryError, jsonResponse, parseBodyWithZod, withIdempotency } from '../middleware'
import { executeQuery } from '../query-engine'
import {
  buildShowcaseMetrics,
  getShowcaseMapBundle,
  getShowcaseOrder,
  listShowcaseServices,
  patchShowcaseService,
  removeShowcaseService,
  resetShowcaseDb,
} from '../showcase/db'

const patchServiceSchema = z.object({
  status: z.enum(['online', 'degraded', 'maintenance']).optional(),
  enabled: z.boolean().optional(),
  verified: z.boolean().optional(),
  weightOrder: z.number().int().nonnegative().optional(),
})

const submitProductSchema = z.object({
  title: z.string().trim().min(2, '标题至少需要 2 个字符'),
  category: z.string().trim().optional(),
})

/** showcase 演练接口：公开免登录演示端点（写入仍校验 Idempotency-Key 与 Zod 契约） */
export const showcaseHandlers = [
  http.get('/v1/showcase/services', ({ request }) => {
    try {
      const result = executeQuery(listShowcaseServices(), new URL(request.url), {
        resourceName: 'showcase-services',
        filterableFields: {
          category: 'exact',
          status: 'exact',
          enabled: 'boolean',
          region: 'exact',
          code: 'text',
          name: 'text',
          latencyMs: 'number',
          capacityPct: 'number',
          updatedAt: 'date',
        },
        sortableFields: [
          'code',
          'name',
          'category',
          'status',
          'rating',
          'monthlyCostCents',
          'latencyMs',
          'capacityPct',
          'weightOrder',
          'updatedAt',
        ],
        searchableFields: ['code', 'name', 'category', 'ownerEmail'],
        defaultSort: 'code',
      })
      return jsonResponse(result, 200, request)
    } catch (error) {
      return handleQueryError(error, request)
    }
  }),

  http.post('/v1/showcase/services/reset', ({ request }) => {
    return withIdempotency(request, 'showcase', async () => {
      resetShowcaseDb()
      return { status: 200, body: { reset: true, total: listShowcaseServices().length } }
    })
  }),

  http.patch('/v1/showcase/services/:id', async ({ request, params }) => {
    const parsed = await parseBodyWithZod(request, patchServiceSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, 'showcase', async () => {
      const updated = patchShowcaseService(String(params.id), parsed.data)
      if (!updated) {
        return { status: 404, body: { code: 'NOT_FOUND', message: '服务节点不存在' } }
      }
      return { status: 200, body: updated }
    })
  }),

  http.delete('/v1/showcase/services/:id', ({ request, params }) => {
    return withIdempotency(request, 'showcase', async () => {
      const removed = removeShowcaseService(String(params.id))
      if (!removed) {
        return { status: 404, body: { code: 'NOT_FOUND', message: '服务节点不存在' } }
      }
      return { status: 204, body: null }
    })
  }),

  http.get('/v1/showcase/orders', ({ request }) => {
    const preset = new URL(request.url).searchParams.get('preset')
    if (preset !== 'active' && preset !== 'archived') {
      return errorResponse(400, 'BAD_REQUEST', 'preset 仅支持 active 或 archived', request)
    }
    return jsonResponse(getShowcaseOrder(preset), 200, request)
  }),

  http.get('/v1/showcase/map', ({ request }) => {
    return jsonResponse(getShowcaseMapBundle(), 200, request)
  }),

  http.get('/v1/showcase/metrics', ({ request }) => {
    const rawJitter = Number(new URL(request.url).searchParams.get('jitter') ?? '0')
    const jitter = Number.isFinite(rawJitter) ? Math.max(0, Math.trunc(rawJitter)) : 0
    return jsonResponse(buildShowcaseMetrics(jitter), 200, request)
  }),

  http.post('/v1/showcase/products', async ({ request }) => {
    const parsed = await parseBodyWithZod(request, submitProductSchema)
    if (!parsed.ok) return parsed.response

    return withIdempotency(request, 'showcase', async () => ({
      status: 201,
      body: {
        id: `prd_showcase_${Date.now()}`,
        title: parsed.data.title,
        category: parsed.data.category ?? 'uncategorized',
        createdAt: new Date().toISOString(),
      },
    }))
  }),
]
